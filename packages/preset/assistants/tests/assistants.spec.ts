import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { afterEach, beforeEach, expect, it, onTestFinished, vi } from 'vitest'
import { Context, Service } from '@deepseek-ai/cordis'
import type { Agent } from '@deepseek-ai/dsh-agent'
import type { PresetDefinition } from '@deepseek-ai/dsh-agent-preset-registry'
import { AssistantFile } from '../src/assistant-file.ts'
import AssistantStore from '../src/index.ts'
import type { AssistantSaveRequest } from '../src/types.ts'

const WRITER: AssistantSaveRequest = { name: 'Writer', description: 'Edits text', instructions: 'Keep {{this}} text.', mode: 'chat' }
const MODEL = { provider: 'openai', model: 'gpt-x' }
let home: string
let path: string

beforeEach(async () => {
  home = await mkdtemp(join(tmpdir(), 'ais-assistants-'))
  path = join(home, 'data', 'assistants', 'assistants.json')
  vi.stubEnv('DSH_HOME', home)
})
afterEach(async () => {
  vi.unstubAllEnvs()
  await rm(home, { recursive: true, force: true })
})

/** Mount the store beside recording stand-ins for the preset registry and the live Agents. */
async function mount(maxAssistants = 20) {
  const presets = new Map<string, PresetDefinition>()
  const agents = new Map<string, Agent>()
  const recorded = new Map<string, string>()
  const ctx = new Context()
  onTestFinished(() => ctx.fiber.dispose())
  class Presets extends Service {
    constructor(ctx: Context) { super(ctx, 'agentPresets') }
    register(definition: PresetDefinition) {
      presets.set(definition.id, definition)
      return Promise.resolve(() => { presets.delete(definition.id); return Promise.resolve() })
    }
    presetForSession(session: { id: string }) { return recorded.get(session.id) ?? null }
  }
  class Agents extends Service {
    constructor(ctx: Context) { super(ctx, 'agents') }
    get(id: string) { return agents.get(id) }
  }
  await ctx.plugin(Presets)
  await ctx.plugin(Agents)
  const fiber = ctx.plugin(AssistantStore, { maxAssistants })
  await fiber.await()
  const agent = (id: string, started = false) => {
    const select = vi.fn()
    const value = { model: { select }, session: { id, header: {}, requestHeader: () => started ? {} : undefined } } as never as Agent
    return { value, select }
  }
  return { ctx, fiber, presets, agents, recorded, agent }
}

it('stores an assistant and registers it as a preset with literal instructions', async () => {
  const { ctx, presets } = await mount()
  const changed = vi.fn()
  ctx.on('assistants/changed', changed)
  const saved = await ctx.assistants.save({ ...WRITER, name: '  Writer\n one ' })
  expect(saved).toMatchObject({ name: 'Writer one', instructions: 'Keep {{this}} text.' })
  expect(await ctx.assistants.list()).toEqual([saved])
  expect(changed).toHaveBeenCalledOnce()
  expect(presets.get(saved.id)).toMatchObject({
    extends: 'chat', name: 'Writer one',
    plugins: [{ id: 'persona', config: { prefix: 'Keep {{this}} text.', literal: true } }],
  })
})

it('keeps the order of an edited assistant and hides a deleted one', async () => {
  const { ctx, presets } = await mount()
  const first = await ctx.assistants.save(WRITER)
  const second = await ctx.assistants.save({ ...WRITER, name: 'Second' })
  const order = presets.get(first.id)?.order
  await ctx.assistants.save({ ...first, name: 'Edited' })
  expect(presets.get(first.id)).toMatchObject({ name: 'Edited', order })
  await ctx.assistants.delete(first.id)
  expect((await ctx.assistants.list()).map(({ id }) => id)).toEqual([second.id])
  expect(presets.get(first.id)).toMatchObject({ hidden: true })
  await expect(ctx.assistants.delete(first.id)).rejects.toMatchObject({ code: 'assistants/rejected' })
})

it('registers the saved assistants again after a restart, and removes the presets with the plugin', async () => {
  const before = await mount()
  const saved = await before.ctx.assistants.save(WRITER)
  const { fiber, presets } = await mount()
  expect([...presets.keys()]).toEqual([saved.id])
  await fiber.dispose()
  expect(presets.size).toBe(0)
})

it('starts new chats on the assistant’s model and leaves chats with an answer alone', async () => {
  const { ctx, agents, recorded, agent } = await mount()
  const { id } = await ctx.assistants.save({ ...WRITER, model: MODEL })
  const fresh = agent('fresh')
  recorded.set('fresh', id)
  await ctx.serial('agent/created', { agent: fresh.value, source: 'startup' })
  expect(fresh.select).toHaveBeenCalledWith(MODEL)

  const blank = agent('blank')
  agents.set('blank', blank.value)
  ctx.emit('agent-preset/selected', 'blank' as never, id)
  expect(blank.select).toHaveBeenCalledWith(MODEL)

  const started = agent('started', true)
  agents.set('started', started.value)
  ctx.emit('agent-preset/selected', 'started' as never, id)
  expect(started.select).not.toHaveBeenCalled()

  const resumed = agent('resumed')
  recorded.set('resumed', id)
  await ctx.serial('agent/created', { agent: resumed.value, source: 'resume' })
  expect(resumed.select).not.toHaveBeenCalled()

  // A choice recorded while the chat was being opened applies once its Agent exists.
  ctx.emit('agent-preset/selected', 'resumed' as never, id)
  await ctx.serial('agent/created', { agent: resumed.value, source: 'resume' })
  expect(resumed.select).toHaveBeenCalledWith(MODEL)
})

it('refuses empty, overlong and surplus assistants', async () => {
  const file = new AssistantFile(path, 1)
  await expect(file.save({ ...WRITER, name: ' ' })).rejects.toMatchObject({ details: { reason: 'empty' } })
  await expect(file.save({ ...WRITER, instructions: 'x'.repeat(20_001) })).rejects.toMatchObject({ details: { reason: 'too-long' } })
  await expect(file.save({ ...WRITER, id: 'missing' })).rejects.toMatchObject({ details: { reason: 'not-found' } })
  const { id } = await file.save(WRITER)
  await expect(file.save(WRITER)).rejects.toMatchObject({ details: { reason: 'full' } })
  await file.remove(id)
  await expect(file.save(WRITER)).resolves.toMatchObject({ name: 'Writer' })
})

it('starts without assistants when the file is damaged, and never overwrites it', async () => {
  await mkdir(dirname(path), { recursive: true })
  await writeFile(path, '{ broken')
  const { ctx, presets } = await mount()
  expect(presets.size).toBe(0)
  await expect(ctx.assistants.save(WRITER)).rejects.toThrow('not a valid assistants file')
  expect(await readFile(path, 'utf8')).toBe('{ broken')
})
