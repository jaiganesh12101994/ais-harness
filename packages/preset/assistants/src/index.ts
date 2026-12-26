/**
 * Assistants: the user's own agent presets, each with a name, instructions, a set of tools and an optional model.
 * @module @deepseek-ai/dsh-assistants
 */
import { Context, Service } from '@deepseek-ai/cordis'
import type { Agent } from '@deepseek-ai/dsh-agent'
import type { PresetDefinition } from '@deepseek-ai/dsh-agent-preset-registry'
import { dshPath } from '@deepseek-ai/dsh-home-paths'
import type { SessionId } from '@deepseek-ai/dsh-session/types'
import { Remote, TypertRemoteService } from '@deepseek-ai/dsh-typert-protocol'
import z from '@deepseek-ai/schemastery'
import { AssistantFile, type StoredAssistant } from './assistant-file.ts'
import type { Assistant, AssistantSaveRequest } from './types.ts'

export type * from './types.ts'

declare module '@deepseek-ai/cordis' {
  interface Context {
    assistants: AssistantStore
  }
}

/** Assistant settings. */
export interface Config {
  /** Most assistants a user can have. Every one keeps its plugins loaded, so a high number uses more memory. */
  maxAssistants: number
}

interface Registered {
  readonly assistant: StoredAssistant
  readonly order: number
  readonly dispose: () => Promise<void>
}

const publicPart = ({ deleted: _deleted, ...assistant }: StoredAssistant): Assistant => assistant

/** The preset an assistant is: its mode's plugins, with the instructions in place of the mode's opening line. */
function presetOf({ id, name, description, instructions, mode, deleted }: StoredAssistant, order: number): PresetDefinition {
  return {
    id, name, order, extends: mode,
    ...description === '' ? {} : { description },
    ...deleted === true ? { hidden: true } : {},
    plugins: [{ id: 'persona', name: '@deepseek-ai/dsh-persona', config: { prefix: instructions, literal: true } }],
  }
}

/** Owns the assistants file, registers each assistant as an agent preset, and starts its chats on its model. */
export class AssistantStore extends TypertRemoteService {
  static inject = ['agentPresets', 'agents']

  static Config = z.object({
    maxAssistants: z.number().step(1).min(1).default(20),
  })

  private readonly file: AssistantFile
  private readonly registered = new Map<string, Registered>()
  /** Order after every shipped preset, then by the time of adding. */
  private nextOrder = 1000
  private changes: Promise<unknown> = Promise.resolve()
  /** Sessions that chose an assistant before their Agent was live. */
  private readonly awaitingAgent = new Set<SessionId>()

  constructor(ctx: Context, config: Config) {
    super(ctx, 'assistants')
    this.file = new AssistantFile(dshPath('data', 'assistants', 'assistants.json'), config.maxAssistants)
  }

  protected async [Service.init](): Promise<void> {
    this.ctx.effect(() => async () => {
      await this.changes
      await Promise.all([...this.registered.values()].map(({ dispose }) => dispose()))
    }, 'assistants: agent presets')
    this.followSelections()
    let stored: StoredAssistant[]
    try {
      stored = await this.file.read()
    } catch (error: unknown) {
      this.ctx.logger.warn('assistants: the saved assistants could not be read; chats that use one cannot open')
      this.ctx.logger.warn(error)
      return
    }
    await this.inOrder(() => Promise.all(stored.map(assistant => this.register(assistant, this.nextOrder++))))
  }

  /**
   * List the assistants that new chats can use.
   * @returns assistants in the order they were added.
   */
  @Remote
  async list(): Promise<Assistant[]> {
    return (await this.file.read()).filter(assistant => assistant.deleted !== true).map(publicPart)
  }

  /**
   * Add an assistant or replace one's content, then announce `assistants/changed`. Open chats keep the earlier content
   * until they are opened again after a restart.
   * @param request - the assistant.
   * @returns the stored assistant.
   */
  @Remote
  async save(request: AssistantSaveRequest): Promise<Assistant> {
    return publicPart(await this.change(() => this.file.save(request)))
  }

  /**
   * Remove an assistant from the list, then announce `assistants/changed`. Its chats keep working, so its content stays
   * in the file.
   * @param id - the assistant's id.
   * @returns the removed assistant.
   */
  @Remote
  async delete(id: string): Promise<Assistant> {
    return publicPart(await this.change(() => this.file.remove(id)))
  }

  /** Store one change and make its preset current; changes run one at a time. */
  private async change(store: () => Promise<StoredAssistant>): Promise<StoredAssistant> {
    const changed = await this.inOrder(async () => {
      const assistant = await store()
      const previous = this.registered.get(assistant.id)
      await previous?.dispose()
      await this.register(assistant, previous?.order ?? this.nextOrder++)
      return assistant
    })
    this.announce()
    return changed
  }

  private async register(assistant: StoredAssistant, order: number): Promise<void> {
    const dispose = await this.ctx.agentPresets.register(presetOf(assistant, order))
    this.registered.set(assistant.id, { assistant, order, dispose })
  }

  private inOrder<T>(operation: () => Promise<T>): Promise<T> {
    const result = this.changes.then(operation)
    this.changes = result.catch(() => undefined)
    return result
  }

  /** Start a chat on its assistant's model; the user can still pick another one afterwards. */
  private followSelections(): void {
    this.ctx.on('agent-preset/selected', (sessionId, preset) => {
      if (this.registered.get(preset)?.assistant.model === undefined) {
        this.awaitingAgent.delete(sessionId)
        return
      }
      const agent = this.ctx.agents.get(sessionId)
      if (agent === undefined) this.awaitingAgent.add(sessionId)
      else this.applyModel(agent, preset)
    })
    this.ctx.on('agent/created', ({ agent, source }): undefined => {
      const chosenBefore = this.awaitingAgent.delete(agent.session.id)
      if (source !== 'startup' && !chosenBefore) return
      const preset = this.ctx.agentPresets.presetForSession(agent.session)
      if (preset !== null) this.applyModel(agent, preset)
    })
  }

  private applyModel(agent: Agent, preset: string): void {
    const model = this.registered.get(preset)?.assistant.model
    const { origin } = agent.session.header
    // A subagent or side chat has its own model rule, and a chat with an answer keeps its model.
    if (model === undefined || origin === 'subagent' || origin === 'side' || agent.session.requestHeader() !== undefined) return
    agent.model.select(model)
  }

  private announce(): void {
    for (const listener of this.ctx.events.dispatch('emit', ['assistants/changed'])) {
      const warn = (error: unknown): void => {
        this.ctx.logger.warn('assistants: an assistants/changed listener failed')
        this.ctx.logger.warn(error)
      }
      try {
        const returned: unknown = listener()
        void Promise.resolve(returned).catch(warn)
      } catch (error: unknown) {
        warn(error)
      }
    }
  }
}

export default AssistantStore
