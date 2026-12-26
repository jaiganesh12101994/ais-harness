// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { SettingsNamespaceView } from '@deepseek-ai/dsh-api-remotes/client'
import { LocalServers } from '../src/client/LocalServers.tsx'
import { en } from '../src/client/locales.ts'
import type { ModelDiscoveryOutcome, ModelsOperations, SettingsWriteOutcome } from '../src/client/operations.ts'

const OLLAMA = 'http://127.0.0.1:11434/v1'
const LM_STUDIO = 'http://127.0.0.1:1234/v1'
const refused: ModelDiscoveryOutcome = { kind: 'refused', message: 'not running' }
const found: ModelDiscoveryOutcome = { kind: 'found', models: [
  { id: 'qwen:8b', name: 'Qwen 8B', contextWindow: 64_000, inputModalities: ['text', 'image'] },
  { id: 'tiny', contextWindow: 8192 },
  { id: 'unsized' },
] }

function namespaceWith(value: object): SettingsNamespaceView {
  return { ns: 'llm-pi-ai', value, revision: 7 } as unknown as SettingsNamespaceView
}

function setup(answers: Record<string, ModelDiscoveryOutcome>, written?: SettingsWriteOutcome) {
  const discover = vi.fn<ModelsOperations['discoverModels']>((_ns, request) =>
    Promise.resolve(answers[request.baseURL ?? ''] ?? refused))
  const write = vi.fn<ModelsOperations['writeSettings']>(() =>
    Promise.resolve(written ?? { kind: 'written', view: namespaceWith({}) }))
  const operations: ModelsOperations = {
    discoverModels: discover, writeSettings: write, storeCredential: vi.fn(), removeCredential: vi.fn(),
  }
  const onAdded = vi.fn((_provider: string, _model: string) => Promise.resolve())
  const element = (taken: readonly string[] = [], value: object = {}, disabled = false) => (
    <LocalServers taken={taken} namespace={namespaceWith(value)} operations={operations}
      t={key => en[key]} disabled={disabled} onAdded={onAdded} />
  )
  return { answers, discover, write, onAdded, element }
}

const copy = (key: keyof typeof en, provider: string): string => en[key].replace('{provider}', provider)
const addButton = (provider: string) => screen.queryByRole<HTMLButtonElement>('button', { name: copy('localAdd', provider) })

afterEach(cleanup)

describe('LocalServers', () => {
  it('adds a found server with its models, and confirms once the provider is listed', async () => {
    const page = setup({ [OLLAMA]: found })
    const view = render(page.element())
    await screen.findByText(en.localModels.replace('{models}', 'Qwen 8B, tiny, unsized'))
    expect(addButton('LM Studio')).toBeNull()
    fireEvent.click(addButton('Ollama')!)
    await waitFor(() => { expect(page.onAdded).toHaveBeenCalledExactlyOnceWith('ollama', 'qwen:8b') })
    expect(page.write).toHaveBeenCalledExactlyOnceWith('llm-pi-ai', [{
      op: 'set', path: ['providers', 'ollama'], value: {
        displayName: 'Ollama', api: 'openai-completions', baseURL: OLLAMA,
        headers: { Authorization: 'Bearer local' },
        models: [
          { id: 'qwen:8b', name: 'Qwen 8B', contextWindow: 64_000, input: ['text', 'image'], maxTokens: 16_000 },
          { id: 'tiny', contextWindow: 8192, maxTokens: 2048 },
          { id: 'unsized' },
        ],
      },
    }], 7)
    view.rerender(page.element(['ollama']))
    expect((await screen.findByRole('status')).textContent)
      .toBe(`${copy('localAdded', 'Ollama')} ${copy('localContext', 'Ollama')}`)
    expect(addButton('Ollama')).toBeNull()
    // Deleting the provider offers it again.
    view.rerender(page.element())
    expect(addButton('Ollama')).not.toBeNull()
    expect(screen.queryByRole('status')).toBeNull()
  })

  it('says how to start when nothing answers, and finds a server started later', async () => {
    const page = setup({})
    render(page.element())
    await screen.findByText(en.localNone)
    page.answers[LM_STUDIO] = found
    fireEvent.click(screen.getByRole('button', { name: en.localCheck }))
    expect(screen.getByRole<HTMLButtonElement>('button', { name: en.localChecking }).disabled).toBe(true)
    await waitFor(() => { expect(addButton('LM Studio')).not.toBeNull() })
    expect(screen.queryByText(en.localNone)).toBeNull()
  })

  it('offers no action for a server without a usable model', async () => {
    render(setup({ [OLLAMA]: { kind: 'found', models: [] } }).element())
    await screen.findByText(en.localNoModels)
    expect(addButton('Ollama')).toBeNull()
  })

  it('leaves out servers that a provider already uses', async () => {
    const page = setup({ [OLLAMA]: found, [LM_STUDIO]: found })
    const providers = { mine: { baseURL: 'http://localhost:11434/v1' }, far: { baseURL: 'http://10.0.0.2:1234/v1' }, bad: { baseURL: 'x' }, none: {} }
    const view = render(page.element([], { providers }))
    await waitFor(() => { expect(addButton('LM Studio')).not.toBeNull() })
    expect(addButton('Ollama')).toBeNull()
    view.rerender(page.element(['lm-studio'], { providers }))
    expect(view.container.innerHTML).toBe('')
  })

  it.each<[SettingsWriteOutcome, string]>([
    [{ kind: 'conflict', message: 'stale' }, en.conflict],
    [{ kind: 'refused', message: 'bad profile' }, 'bad profile'],
  ])('shows a save that did not land: %o', async (outcome, message) => {
    const page = setup({ [OLLAMA]: found }, outcome)
    render(page.element())
    await waitFor(() => { expect(addButton('Ollama')).not.toBeNull() })
    fireEvent.click(addButton('Ollama')!)
    expect((await screen.findByRole('alert')).textContent).toBe(message)
    expect(page.onAdded).not.toHaveBeenCalled()
    expect(addButton('Ollama')!.disabled).toBe(false)
  })

  it('waits for the page to be ready before adding', async () => {
    render(setup({ [OLLAMA]: found }).element([], {}, true))
    await waitFor(() => { expect(addButton('Ollama')?.disabled).toBe(true) })
  })
})
