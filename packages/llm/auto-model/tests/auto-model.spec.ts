import { expect, it, onTestFinished, vi } from 'vitest'
import { Context } from '@deepseek-ai/cordis'
import Loader from '@deepseek-ai/cordis-plugin-loader'
import AgentRegistry, { type Agent } from '@deepseek-ai/dsh-agent'
import AgentLoop from '@deepseek-ai/dsh-agent-loop'
import { brandString } from '@deepseek-ai/dsh-brand'
import LlmRuntime, { createUserMessage, LlmAdapter } from '@deepseek-ai/dsh-llm'
import type { GenerateOptions, LlmModelInfo, StreamChunk } from '@deepseek-ai/dsh-llm'
import type { ToolCallId } from '@deepseek-ai/dsh-llm/types'
import type { SessionId } from '@deepseek-ai/dsh-session'
import PersistedSessionDataService from '@deepseek-ai/dsh-session-data-persisted'
import SessionProjectionRegistry from '@deepseek-ai/dsh-session-projection'
import SessionStore from '@deepseek-ai/dsh-session-store'
import SystemPrompt from '@deepseek-ai/dsh-system-prompt'
import * as NativeToolRegistry from '@deepseek-ai/dsh-tool-registry-native'
import ToolRuntime, { defineTool } from '@deepseek-ai/dsh-tools'
import * as AutoModel from '../src/index.ts'

const QUICK = { provider: 'mock', model: 'quick' }

type Reply = string | { tool: string } | Error

/** Answers each request with the next scripted reply and records the model and tools it was sent. */
class ScriptedAdapter extends LlmAdapter {
  readonly seen: string[] = []
  readonly tools: string[][] = []
  catalog: () => Promise<LlmModelInfo[]> = () => Promise.resolve([{ provider: 'mock', id: 'quick', name: 'Quick' }, { provider: 'mock', id: 'main', name: 'Main' }])

  constructor(private readonly replies: Reply[]) { super() }

  contextWindow: number | undefined = 128_000

  override resolveModel(provider: string, model: string) {
    const context = this.contextWindow === undefined ? {} : { context: { contextWindow: this.contextWindow } }
    return Promise.resolve({ provider, id: model, name: model, defaultMaxTokens: 32_000, ...context })
  }

  override listModels() { return this.catalog() }

  async * stream(options: GenerateOptions): AsyncIterable<StreamChunk> {
    this.seen.push(options.model)
    this.tools.push((options.tools ?? []).map(tool => tool.name))
    const reply = this.replies.shift() ?? 'ok'
    if (reply instanceof Error) throw reply
    if (typeof reply === 'string') {
      yield { type: 'block-start', index: 0, blockType: 'text' }
      yield { type: 'text-delta', index: 0, text: reply }
      yield { type: 'block-end', index: 0, block: { type: 'text', text: reply } }
      yield { type: 'finish', reason: { kind: 'stop' } }
      return
    }
    const id = brandString<ToolCallId>(`call-${this.seen.length}`)
    yield { type: 'block-start', index: 0, blockType: 'tool-call' }
    yield { type: 'tool-call-delta', index: 0, id, name: reply.tool, argumentsDelta: '{}' }
    yield { type: 'block-end', index: 0, block: { type: 'tool-call', id, name: reply.tool, arguments: '{}' } }
    yield { type: 'finish', reason: { kind: 'tool-calls' } }
  }
}

async function mount(replies: Reply[], config: object = { model: QUICK }) {
  const ctx = new Context()
  onTestFinished(() => ctx.fiber.dispose())
  await ctx.plugin(Loader)
  await ctx.plugin(LlmRuntime)
  await ctx.plugin(SessionStore)
  await ctx.plugin(PersistedSessionDataService)
  await ctx.plugin(SessionProjectionRegistry)
  await ctx.plugin(SystemPrompt)
  await ctx.plugin(ToolRuntime)
  await ctx.plugin(NativeToolRegistry)
  await ctx.plugin(AgentRegistry)
  await ctx.plugin(AgentLoop, {})
  const adapter = new ScriptedAdapter(replies)
  ctx.llm.registerAdapter(['mock'], adapter)
  ctx.tools.register(defineTool({
    name: 'look', host: 'independent', description: 'Look.', parameters: {},
    output: { schema: { type: 'object', additionalProperties: false, properties: {} }, render: () => [{ type: 'text', text: 'seen' }] },
    execute: () => Promise.resolve({}),
  }))
  ctx.loader.internal = { version: 'v2', import: () => Promise.resolve(AutoModel) } as never
  const id = await ctx.loader.create({ name: '@deepseek-ai/dsh-auto-model', config })
  await ctx.loader.await()
  return { ctx, adapter, configure: (next: object) => ctx.loader.update(id, { config: next }), unload: () => ctx.loader.remove(id) }
}

let chats = 0
async function chat(ctx: Context, model = 'main', meta?: object): Promise<Agent> {
  const { agent } = await ctx.agents.create({
    sessionId: brandString<SessionId>(`auto-${++chats}`), agentOptions: { provider: 'mock', model }, ...meta === undefined ? {} : { meta },
  })
  return agent
}

async function say(agent: Agent, text = 'hi', content?: object[]): Promise<void> {
  agent.followup(createUserMessage({ content: (content ?? [{ type: 'text', text }]) as never, source: { kind: 'user' } }))
  await agent.whenIdle()
}

const reasons = (agent: Agent) => agent.session.snapshotEvents()
  .flatMap(event => event.type === 'auto-model/route' ? [`${event.data.to}:${event.data.reason}`] : [])

it('does nothing until a quick model is chosen, while it is off, and when both models are the same', async () => {
  for (const [config, model] of [[{}, 'main'], [{ model: QUICK, enabled: false }, 'main'], [{ model: QUICK }, 'quick']] as const) {
    const { ctx, adapter } = await mount([], config)
    const agent = await chat(ctx, model)
    await say(agent)
    expect(adapter.seen).toEqual([model])
    expect(adapter.tools[0]).toEqual(['look'])
    expect(reasons(agent)).toEqual([])
  }
})

it('keeps a simple chat on the quick model', async () => {
  const { ctx, adapter } = await mount([])
  const agent = await chat(ctx)
  await say(agent)
  await say(agent)
  expect(adapter.seen).toEqual(['quick', 'quick'])
  expect(adapter.tools[0]).toContain('use_main_model')
  expect(reasons(agent)).toEqual(['quick:new-chat'])
})

it('hands a harder task to the main model in the same turn and stays there', async () => {
  const { ctx, adapter } = await mount([{ tool: 'use_main_model' }, { tool: 'look' }, 'done'])
  const agent = await chat(ctx)
  await say(agent, 'build it')
  await say(agent, 'thanks')
  expect(adapter.seen).toEqual(['quick', 'main', 'main', 'main'])
  expect(adapter.tools.slice(1).flat()).not.toContain('use_main_model')
  expect(reasons(agent)).toEqual(['quick:new-chat', 'main:handover'])
  expect(agent.model.current()).toEqual({ provider: 'mock', model: 'main' })
})

it('sends long messages and attachments to the main model', async () => {
  const { ctx, adapter } = await mount([], { model: QUICK, maxInputChars: 10 })
  await say(await chat(ctx), 'x'.repeat(11))
  const agent = await chat(ctx)
  await say(agent)
  await say(agent, 'x'.repeat(11))
  await say(await chat(ctx), '', [{ type: 'image', mimeType: 'image/png', data: 'AA==' }])
  expect(adapter.seen).toEqual(['main', 'quick', 'main', 'main'])
  expect(reasons(agent)).toEqual(['quick:new-chat', 'main:input'])
})

it('moves on when the quick model needs many steps', async () => {
  const { ctx, adapter } = await mount([{ tool: 'look' }, { tool: 'look' }, { tool: 'look' }, 'done'], { model: QUICK, maxSteps: 2 })
  const agent = await chat(ctx)
  await say(agent)
  expect(adapter.seen).toEqual(['quick', 'quick', 'main', 'main'])
  expect(reasons(agent)).toEqual(['quick:new-chat', 'main:steps'])
})

it('uses the main model after the quick model fails', async () => {
  const { ctx, adapter } = await mount([new Error('down')])
  const agent = await chat(ctx)
  await say(agent)
  await say(agent)
  expect(adapter.seen.at(0)).toBe('quick')
  expect(adapter.seen.at(-1)).toBe('main')
  expect(reasons(agent)).toEqual(['quick:new-chat', 'main:failure'])
})

it('starts on the main model when the quick one is missing, unreadable or slow to look up', async () => {
  const { ctx, adapter } = await mount([])
  adapter.catalog = () => Promise.resolve([{ provider: 'mock', id: 'main', name: 'Main' }])
  await say(await chat(ctx))
  adapter.catalog = () => Promise.reject(new Error('offline'))
  await say(await chat(ctx))
  adapter.catalog = () => new Promise(() => {})
  await say(await chat(ctx))
  expect(adapter.seen).toEqual(['main', 'main', 'main'])
}, 15_000)

it('starts on the main model when its context window cannot take over a chat', async () => {
  const { ctx, adapter } = await mount([])
  for (const contextWindow of [121_999, undefined, 122_000]) {
    adapter.contextWindow = contextWindow
    await say(await chat(ctx))
  }
  expect(adapter.seen).toEqual(['main', 'main', 'quick'])
})

it('respects a model the user picks later', async () => {
  const { ctx, adapter } = await mount([])
  const agent = await chat(ctx)
  await say(agent)
  agent.model.select({ provider: 'mock', model: 'other' })
  await say(agent)
  await say(agent)
  expect(adapter.seen).toEqual(['quick', 'other', 'other'])
  expect(adapter.tools[1]).not.toContain('use_main_model')
})

it('keeps a model the user picks during the lookup', async () => {
  const { ctx, adapter } = await mount([])
  const agent = await chat(ctx)
  const { catalog } = adapter
  adapter.catalog = () => {
    agent.model.select({ provider: 'mock', model: 'other' })
    return catalog()
  }
  await say(agent)
  expect(adapter.seen).toEqual(['other'])
})

it('returns open chats to the main model when turned off, and leaves subagents alone', async () => {
  const { ctx, adapter, configure } = await mount([])
  await say(await chat(ctx, 'main', { origin: 'subagent' }))
  const agent = await chat(ctx)
  await say(agent)
  await configure({ model: QUICK, enabled: false })
  await say(agent)
  expect(adapter.seen).toEqual(['main', 'quick', 'main'])
  expect(reasons(agent)).toEqual(['quick:new-chat', 'main:off'])
})

it('withdraws the hand-over tool with the plugin', async () => {
  const { ctx, unload } = await mount([])
  const agent = await chat(ctx)
  await say(agent)
  expect(ctx.tools.get('use_main_model', agent)).toBeDefined()
  await unload()
  await vi.waitFor(() => { expect(ctx.tools.get('use_main_model', agent)).toBeUndefined() })
})
