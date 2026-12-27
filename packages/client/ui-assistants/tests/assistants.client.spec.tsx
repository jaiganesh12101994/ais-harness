// @vitest-environment jsdom
/** The page: ready-made assistants, the form, deleting, failures and starting a chat. */
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import type { ComponentType } from 'react'
import { afterEach, expect, it, vi } from 'vitest'
import type { Assistant } from '@deepseek-ai/dsh-api-remotes/client'
import { createSnapshotStore } from '@deepseek-ai/dsh-client-store'
import { bindSnapshotSelector } from '@deepseek-ai/dsh-client-test-runtime'
import type {} from '../src/client/index.ts'
import type { AssistantsState } from '../src/client/assistants-controller.ts'
import { AssistantsPage, type AssistantsPageProps } from '../src/client/AssistantsPage.tsx'
import * as locales from '../src/client/locales.ts'
import { TEMPLATES } from '../src/client/templates.ts'
import { apply as hostApply } from '../src/index.ts'

afterEach(cleanup)
const { en } = locales

const WRITER: Assistant = { id: 'assistant-1', name: 'Writer', description: 'Edits', instructions: 'Edit text.', mode: 'chat' }

function show(assistants: Assistant[], failure: AssistantsState['failure'] = null) {
  const state = createSnapshotStore<AssistantsState>({ assistants, busy: false, failure })
  const catalog = createSnapshotStore({
    value: { groups: [{ id: 'openai', name: 'OpenAI', models: [{ id: 'gpt-x', name: 'GPT X' }] }] },
  })
  const actions = {
    load: vi.fn(() => Promise.resolve()), save: vi.fn(() => Promise.resolve(true)),
    remove: vi.fn(() => Promise.resolve(true)), startChat: vi.fn(),
  }
  const Page = AssistantsPage as ComponentType<Partial<AssistantsPageProps>>
  render(<Page {...actions} groups={groups => groups} useAssistants={bindSnapshotSelector(state)}
    useCatalog={bindSnapshotSelector(catalog) as never} t={((key: keyof typeof en) => en[key]) as AssistantsPageProps['t']} />)
  return actions
}

it('starts from a ready-made assistant, chooses a model and saves', async () => {
  const { load, save } = show([])
  expect(load).toHaveBeenCalled()
  expect(screen.getByText(en.empty)).toBeTruthy()
  fireEvent.click(screen.getByRole('button', { name: `${en.use}: ${en['template.review.name']}` }))
  fireEvent.change(screen.getByLabelText(en.name), { target: { value: 'My reviewer' } })
  fireEvent.click(screen.getByRole('button', { name: `${en.model} ${en.modelDefault}` }))
  fireEvent.click(await screen.findByText('GPT X'))
  fireEvent.click(screen.getByRole('button', { name: en.save }))
  expect(save).toHaveBeenCalledWith({
    name: 'My reviewer', description: en['template.review.description'],
    instructions: TEMPLATES.find(({ id }) => id === 'review')?.instructions, mode: 'standard',
    model: { provider: 'openai', model: 'gpt-x' },
  })
  await waitFor(() => { expect(screen.getByRole('heading', { name: en.title })).toBeTruthy() })
})

it('starts a chat, edits, and deletes only after confirmation', () => {
  const { startChat, save, remove } = show([WRITER])
  fireEvent.click(screen.getByRole('button', { name: `${en.startChat}: Writer` }))
  expect(startChat).toHaveBeenCalledWith('assistant-1')
  fireEvent.click(screen.getByRole('button', { name: `${en.delete}: Writer` }))
  expect(remove).not.toHaveBeenCalled()
  fireEvent.click(screen.getByRole('button', { name: en.delete }))
  expect(remove).toHaveBeenCalledWith('assistant-1')
  cleanup()
  const edited = show([WRITER])
  fireEvent.click(screen.getByRole('button', { name: `${en.edit}: Writer` }))
  fireEvent.click(screen.getByRole('button', { name: en.save }))
  expect(edited.save).toHaveBeenCalledWith(WRITER)
  expect(save).not.toHaveBeenCalled()
})

it('shows a failure and ships complete dictionaries', () => {
  show([WRITER], 'full')
  expect(screen.getByRole('alert').textContent).toBe(en['failed.full'])
  for (const dictionary of Object.values(locales)) expect(Object.keys(dictionary)).toEqual(Object.keys(en))
  expect(hostApply()).toBeUndefined()
})
