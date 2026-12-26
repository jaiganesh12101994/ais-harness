// @vitest-environment jsdom
/** The page through its real plugin body: notes, edits, failures, the switch, and disposal. */
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import type { ComponentType } from 'react'
import { afterEach, expect, it, onTestFinished, vi } from 'vitest'
import { Context } from '@deepseek-ai/cordis'
import type { MemoryNote } from '@deepseek-ai/dsh-api-remotes/client'
import Schema from '@deepseek-ai/schemastery'
import { LocaleRuntime } from '@deepseek-ai/dsh-client-locale/client'
import { bindSnapshotSelector, TestRemote } from '@deepseek-ai/dsh-client-test-runtime'
import { SlotRegistry } from '@deepseek-ai/dsh-client-ui-renderer/client'
import { apply as settingsApply, inject as settingsInject } from '@deepseek-ai/dsh-client-ui-settings/client'
import { apply, inject } from '../src/client/index.ts'
import { apply as hostApply } from '../src/index.ts'
import { MemorySection, type MemorySectionInjected, type MemorySectionProps } from '../src/client/MemorySection.tsx'
import { en } from '../src/client/locales.ts'

globalThis.ResizeObserver ??= class { observe() {} unobserve() {} disconnect() {} } as unknown as typeof ResizeObserver
afterEach(cleanup)

const note = (id: string, text: string, project?: string): MemoryNote =>
  ({ id, text, createdAt: 1, updatedAt: 1, ...project === undefined ? {} : { project } })
const ok = <T,>(value: T) => ({ ok: true as const, value })
const refused = (reason: string) => ({ ok: false as const, error: { code: 'memories/rejected', message: reason, details: { reason } } })

async function mount(initial: MemoryNote[], served = true) {
  let notes = initial
  const memories = {
    list: vi.fn(async (): Promise<unknown> => ok(notes)),
    save: vi.fn(async ({ id, text }: { id?: string; text: string }): Promise<unknown> => {
      notes = id === undefined ? [...notes, note(`n${notes.length}`, text)] : notes.map(entry => entry.id === id ? { ...entry, text } : entry)
      return ok(notes[0])
    }),
    delete: vi.fn(async (id: string): Promise<unknown> => {
      notes = notes.filter(entry => entry.id !== id)
      return ok(note(id, ''))
    }),
  }
  const ctx = new Context()
  onTestFinished(() => ctx.fiber.dispose())
  await ctx.plugin(SlotRegistry).await()
  ctx.provide('locale', new LocaleRuntime(ctx))
  const remote = new TestRemote(ctx, {
    memories,
    settings: { describe: async () => ok({ writable: true, hasDocument: true, namespaces: served
      ? [{ ns: 'memory', schema: JSON.parse(JSON.stringify(Schema.object({ enabled: Schema.boolean() }).toJSON())), value: { enabled: true }, applies: 'live', secrets: [], revision: 1 }]
      : [] }) },
  } as never)
  await ctx.plugin({ inject: [...settingsInject], apply: settingsApply }).await()
  const slots = ctx.get('slots') as SlotRegistry
  slots.register({ name: 'root', children: { 'settings.section': { kind: 'list', scope: 'root' } } } as never, () => null)
  const fiber = ctx.plugin({ inject, apply })
  await fiber.await()
  await ctx.configForms.describe().ensure()
  const entries = () => slots.entries('settings.section')
  const show = () => {
    const face = entries()[0]!.inject!() as unknown as MemorySectionInjected
    const Page = MemorySection as unknown as ComponentType<Partial<MemorySectionProps>>
    render(<Page {...face} useMemory={bindSnapshotSelector(face.hooks.memory)} useSettings={bindSnapshotSelector(face.hooks.settings)}
      t={((key: keyof typeof en) => en[key]) as MemorySectionProps['t']} />)
  }
  return { ctx, memories, remote, fiber, entries, show, setNotes: (next: MemoryNote[]) => { notes = next } }
}

it('appears only while the Host serves memory and leaves with the plugin', async () => {
  expect(hostApply).not.toThrow()
  expect((await mount([], false)).entries()).toHaveLength(0)
  const page = await mount([])
  expect(page.entries()[0]!.options).toMatchObject({ id: 'memory', order: 15 })
  await page.fiber.dispose()
  expect(page.entries()).toHaveLength(0)
})

it('groups notes by folder and adds, edits and deletes them', async () => {
  const { memories, show } = await mount([note('p', 'Uses pnpm', 'E:/app'), note('g', 'Short answers')])
  show()
  await screen.findByText('Uses pnpm')
  expect(screen.getAllByRole('heading', { level: 3 }).map(heading => heading.textContent)).toEqual(['Every project', 'E:/app'])
  const field = screen.getByRole('textbox', { name: 'Add note' })
  expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Add note' }).disabled).toBe(true)
  fireEvent.change(field, { target: { value: 'Speaks Tamil' } })
  fireEvent.submit(field.closest('form')!)
  await screen.findByText('Speaks Tamil')
  await waitFor(() => { expect((field as HTMLInputElement).value).toBe('') })

  fireEvent.click(screen.getByRole('button', { name: 'Edit note: Short answers' }))
  const editor = screen.getByRole('textbox', { name: 'Edit note' })
  fireEvent.change(editor, { target: { value: 'Long answers' } })
  fireEvent.click(screen.getByRole('button', { name: 'Save' }))
  await screen.findByText('Long answers')
  expect(memories.save).toHaveBeenLastCalledWith({ text: 'Long answers', id: 'g' })

  const project = screen.getByRole('region', { name: 'E:/app' })
  fireEvent.click(within(project).getByRole('button', { name: 'Delete note: Uses pnpm' }))
  fireEvent.click(within(project).getByRole('button', { name: 'Cancel' }))
  expect(memories.delete).not.toHaveBeenCalled()
  fireEvent.click(within(project).getByRole('button', { name: 'Delete note: Uses pnpm' }))
  fireEvent.click(within(project).getByRole('button', { name: 'Delete note' }))
  await waitFor(() => { expect(screen.queryByText('Uses pnpm')).toBeNull() })
})

it('keeps the typed note and explains a refused change', async () => {
  const { memories, show } = await mount([note('g', 'one')])
  show()
  await screen.findByText('one')
  const field = screen.getByRole<HTMLInputElement>('textbox', { name: 'Add note' })
  fireEvent.change(field, { target: { value: 'two' } })
  memories.save.mockResolvedValueOnce(refused('full'))
  fireEvent.submit(field.closest('form')!)
  expect((await screen.findByRole('alert')).textContent).toBe(en['failed.full'])
  expect(field.value).toBe('two')
  memories.save.mockRejectedValueOnce(new Error('offline'))
  fireEvent.submit(field.closest('form')!)
  await screen.findByText(en['failed.save'])
  memories.delete.mockResolvedValueOnce(refused('not-found'))
  fireEvent.click(screen.getByRole('button', { name: 'Delete note: one' }))
  fireEvent.click(screen.getByRole('button', { name: 'Delete note' }))
  await screen.findByText(en['failed.remove'])
})

it('shows notes a conversation saves, and recovers from a failed read', async () => {
  const { memories, remote, show, setNotes } = await mount([])
  remote.emit('memory/changed', [])
  expect(memories.list).not.toHaveBeenCalled()
  memories.list.mockRejectedValueOnce(new Error('offline'))
  show()
  await screen.findByText(en['failed.load'])
  setNotes([note('a', 'From chat')])
  remote.emit('memory/changed', [])
  await screen.findByText('From chat')
  expect(screen.queryByRole('alert')).toBeNull()
})

it('writes the switch to the memory settings', async () => {
  const { ctx, show } = await mount([])
  show()
  await screen.findByText(en.empty)
  const set = vi.spyOn(ctx.configForms.get('memory'), 'set').mockResolvedValue(true)
  fireEvent.click(screen.getByRole('switch', { name: 'Use memory' }))
  expect(set).toHaveBeenCalledWith('enabled', false)
})
