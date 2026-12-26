/**
 * Automatic model choice: a new chat starts on a quick model and moves to the model the user chose once a task needs it.
 * @module @deepseek-ai/dsh-auto-model
 */
import type { Context, Volatile } from '@deepseek-ai/cordis'
import type {} from '@deepseek-ai/cordis-plugin-loader'
import type { Agent } from '@deepseek-ai/dsh-agent'
import type { ModelSelection } from '@deepseek-ai/dsh-agent/types'
import type { ReasoningEffortId, UserMessage } from '@deepseek-ai/dsh-llm/types'
import { brandString } from '@deepseek-ai/dsh-brand'
import type { ProjectionDefinition } from '@deepseek-ai/dsh-session-projection'
import z from '@deepseek-ai/schemastery'
import { z as zod } from 'zod'
import { mainModelTool } from './tool.ts'
import type { AutoModelReason, ModelRoute } from './types.ts'

export type * from './types.ts'

/** Automatic model choice settings. */
export interface Config {
  /** Whether new chats start on the quick model. Turning it off returns open chats to the main model. */
  enabled: Volatile<boolean>
  /** Quick model; `none` keeps every chat on the model the user chose. */
  model: Volatile<ModelRoute | 'none'>
  /** Longest message, in characters, that a quick model receives. */
  maxInputChars: number
  /** Most steps one turn runs on the quick model. */
  maxSteps: number
  /**
   * Smallest context window, in tokens left after the output reservation, that the main model needs to take over a chat.
   * Compaction refuses a switch to a window that its headroom fills.
   */
  minMainContextTokens: number
}

/** Services used by the plugin. */
export const inject = ['agents', 'llm', 'sessionProjections', 'tools']

/** Settings schema; `enabled` and `model` apply without a restart. */
export const Config = z.object({
  enabled: z.boolean().default(true).volatile(),
  model: z.union(['none', z.object({
    provider: z.string().min(1).required(), model: z.string().min(1).required(),
  })]).default('none').volatile(),
  maxInputChars: z.number().step(1).min(1).default(2000),
  maxSteps: z.number().step(1).min(1).default(5),
  minMainContextTokens: z.number().step(1).min(0).default(90_000),
})

/** A chat that currently runs on its quick model. */
interface QuickState {
  readonly quick: ModelRoute
  readonly main: ModelSelection
  /** The last turn on the quick model ended with an error. */
  readonly failed: boolean
}

/** Longest wait for the providers' model details before the chat starts on the main model. */
const LOOKUP_TIMEOUT_MS = 3000

const route = zod.object({ provider: zod.string().min(1), model: zod.string().min(1) })

const sameRoute = (left: ModelRoute, right: ModelRoute): boolean =>
  left.provider === right.provider && left.model === right.model

const projection: Omit<ProjectionDefinition<'autoModel', QuickState | null>, 'wire'> = {
  key: 'autoModel',
  stateVersion: 1,
  stateSchema: zod.object({
    quick: route,
    main: route.extend({ reasoningEffort: zod.string().min(1).transform(brandString<ReasoningEffortId>).exactOptional() }),
    failed: zod.boolean(),
  }).nullable(),
  init: () => null,
  apply: (state, event) => {
    if (event.type === 'auto-model/route') {
      return event.data.to === 'main' ? null : { quick: event.data.quick, main: event.data.main, failed: false }
    }
    if (state === null) return state
    // Another recorded choice is the user's own; it ends automatic choice for this chat.
    if (event.type === 'model/selection') return sameRoute(event.data, state.quick) ? state : null
    if (event.type === 'turn/end' && event.data.reason.kind === 'error') return { ...state, failed: true }
    return state
  },
}

/** Whether the user's input is short text a quick model can receive. */
function isShortText(messages: readonly UserMessage[], maxChars: number): boolean {
  let length = 0
  for (const { content, source } of messages) {
    if (source.kind !== 'user') continue
    for (const block of content) {
      if (block.type !== 'text') return false
      length += block.text.length
    }
  }
  return length <= maxChars
}

/**
 * Choose between the quick and the main model at the start of each turn and offer the quick model a hand-over tool.
 * @param ctx - host context.
 * @param config - automatic model choice settings.
 */
export async function apply(ctx: Context, config: Config): Promise<void> {
  const state = await ctx.sessionProjections.register(projection)
  const offered = new Map<Agent, () => unknown>()
  const quickOf = (agent: Agent): QuickState | null => state.stateOf(agent.session)

  const withdraw = (agent: Agent): void => {
    void offered.get(agent)?.()
    offered.delete(agent)
  }
  const toMain = (agent: Agent, reason: AutoModelReason): void => {
    const current = quickOf(agent)
    if (current === null) return
    const { quick, main } = current
    agent.session.append('auto-model/route', { to: 'main', quick, main, reason })
    agent.model.select(main)
    // The main model's first request already leaves the tool out; a call in the running step still completes.
    withdraw(agent)
  }
  const offer = (agent: Agent): void => {
    if (offered.has(agent)) return
    offered.set(agent, agent.ctx.tools.register(mainModelTool((caller) => {
      const model = quickOf(caller)?.main.model
      toMain(caller, 'handover')
      return model
    })))
  }

  /** Why the providers' details rule the quick model out, or undefined when the chat can start on it. */
  const obstacle = async (quick: ModelRoute, main: ModelSelection, signal: AbortSignal): Promise<string | undefined> => {
    if (!await ctx.llm.isModelInCatalog(quick.provider, quick.model)) return `${quick.provider}/${quick.model} is not available`
    const { context, defaultMaxTokens } = await ctx.llm.resolveModelInfo(main.provider, main.model, signal)
    const room = (context?.contextWindow ?? 0) - (defaultMaxTokens ?? 0)
    return room >= config.minMainContextTokens
      ? undefined
      : `the context window of ${main.provider}/${main.model} is unknown or too small to take over a chat`
  }

  /** The configured quick model, when this chat can start on it. */
  const quickFor = async (
    agent: Agent, messages: readonly UserMessage[], main: ModelSelection, signal: AbortSignal,
  ): Promise<ModelRoute | undefined> => {
    const quick = config.model.get()
    if (!config.enabled.get() || quick === 'none' || sameRoute(quick, main)) return undefined
    if (agent.session.requestHeader() !== undefined) return undefined
    if (agent.session.header.origin === 'subagent' || agent.session.header.origin === 'side') return undefined
    // Work that no user message started, such as a scheduled task, keeps the chosen model.
    if (!messages.some(message => message.source.kind === 'user') || !isShortText(messages, config.maxInputChars)) return undefined
    const { promise: stopped, resolve: stop } = Promise.withResolvers<string>()
    const timer = setTimeout(() => { stop('the model details took too long') }, LOOKUP_TIMEOUT_MS)
    const abort = (): void => { stop('the turn was canceled') }
    signal.addEventListener('abort', abort, { once: true })
    try {
      const reason = await Promise.race([obstacle(quick, main, signal), stopped])
      if (reason === undefined) return { provider: quick.provider, model: quick.model }
      ctx.logger.warn(`auto-model: ${reason}; this chat starts on its main model`)
    } catch (error: unknown) {
      ctx.logger.warn('auto-model: the models could not be checked; this chat starts on its main model')
      ctx.logger.warn(error)
    } finally {
      clearTimeout(timer)
      signal.removeEventListener('abort', abort)
    }
    return undefined
  }

  ctx.on('agent/turn-starting', async ({ agent, messages, signal }) => {
    const current = quickOf(agent)
    if (current === null) {
      const main = agent.model.current()
      const quick = main === undefined ? undefined : await quickFor(agent, messages, main, signal)
      // The user can pick another model during the lookup; that choice stands.
      const unchanged = main !== undefined && JSON.stringify(agent.model.current()) === JSON.stringify(main)
      if (unchanged && quick !== undefined && !signal.aborted) {
        agent.session.append('auto-model/route', { to: 'quick', quick, main: { ...main }, reason: 'new-chat' })
        agent.model.select(quick)
      }
    } else if (!config.enabled.get() || config.model.get() === 'none') toMain(agent, 'off')
    else if (current.failed) toMain(agent, 'failure')
    else if (!isShortText(messages, config.maxInputChars)) toMain(agent, 'input')
    if (quickOf(agent) === null) withdraw(agent)
    else offer(agent)
  })
  // This step already has its model, so the step that reaches the limit is the last quick one.
  ctx.on('agent/pre-step', ({ agent, step }, next) => {
    if (step >= config.maxSteps) toMain(agent, 'steps')
    return next()
  }, { prepend: true })
  ctx.on('agent/disposed', ({ agent }) => { offered.delete(agent) })
  ctx.effect(() => () => {
    for (const agent of offered.keys()) withdraw(agent)
  }, 'auto-model: hand-over tools')
}
