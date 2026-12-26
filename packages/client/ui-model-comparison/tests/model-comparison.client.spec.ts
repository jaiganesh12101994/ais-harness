/** The comparison state: choosing models, streaming answers, stopping, and broken connections. */
import type { ComparisonFrame } from '@deepseek-ai/dsh-api-remotes/client'
import { expect, it, onTestFinished, vi } from 'vitest'
import { ComparisonController, MAX_MODELS } from '../src/client/comparison-controller.ts'
import { apply as hostApply } from '../src/index.ts'

const model = (name: string) => ({ provider: 'p', model: name, name })

function mount(answer: (request: { model: string }, signal: AbortSignal) => AsyncIterable<ComparisonFrame>) {
  return new ComparisonController({ remote: { modelComparison: { answer } } } as never)
}

it('adds, removes and limits the chosen models', () => {
  expect(hostApply).not.toThrow()
  const controller = mount(async function* () {})
  for (const name of ['a', 'b', 'c', 'd', 'e']) controller.toggle(model(name))
  expect(controller.state.getSnapshot().models).toHaveLength(MAX_MODELS)
  controller.toggle(model('a'))
  expect(controller.state.getSnapshot().models.map(chosen => chosen.name)).toEqual(['b', 'c', 'd'])
})

it('settles every answer on its own', async () => {
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
  onTestFinished(() => { warn.mockRestore() })
  const controller = mount(async function* ({ model: name }) {
    if (name === 'broken') throw new Error('offline')
    yield { type: 'thinking' }
    yield { type: 'text', text: 'Hello ' }
    yield { type: 'text', text: name }
    if (name === 'refused') yield { type: 'failed', message: 'No key', code: 'AUTH' }
    else yield { type: 'done', durationMs: 1200, truncated: false, usage: { inputTokens: 1, outputTokens: 7 }, usd: 0.01 }
  })
  for (const name of ['good', 'refused', 'broken']) controller.toggle(model(name))
  controller.setQuestion('Hi')
  controller.ask()
  await vi.waitFor(() => {
    expect(controller.state.getSnapshot().answers).toEqual([
      { ...model('good'), status: 'done', text: 'Hello good', durationMs: 1200, truncated: false, outputTokens: 7, usd: 0.01 },
      { ...model('refused'), status: 'failed', text: 'Hello refused', error: 'No key' },
      { ...model('broken'), status: 'failed', text: '' },
    ])
  })
  expect(controller.state.getSnapshot().asked).toBe('Hi')
})

it('stops unfinished answers, keeps their text, and closes the requests', async () => {
  let closed = 0
  const controller = mount(async function* (_request, signal) {
    signal.addEventListener('abort', () => { closed++ })
    yield { type: 'text', text: 'Partial' }
    await new Promise((resolve) => { signal.addEventListener('abort', resolve) })
    yield { type: 'text', text: ' late' }
  })
  controller.toggle(model('a'))
  controller.toggle(model('b'))
  controller.ask()
  await vi.waitFor(() => { expect(controller.state.getSnapshot().answers.map(answer => answer.text)).toEqual(['Partial', 'Partial']) })
  controller.stop()
  expect(closed).toBe(2)
  await new Promise(resolve => setTimeout(resolve, 80))
  expect(controller.state.getSnapshot().answers).toMatchObject([{ status: 'stopped', text: 'Partial' }, { status: 'stopped', text: 'Partial' }])
})
