/** The assistants the page shows, and the changes it sends. */
import type { Context } from '@deepseek-ai/cordis'
import type { Assistant, AssistantSaveRequest } from '@deepseek-ai/dsh-api-remotes/client'
import { createSnapshotStore } from '@deepseek-ai/dsh-client-store'

/** What went wrong in the last request. */
export type AssistantsFailure = 'load' | 'save' | 'full' | 'delete'

/** Page state. */
export interface AssistantsState {
  /** Assistants in the order they were added; undefined until the first answer. */
  assistants: readonly Assistant[] | undefined
  /** Whether a change is being sent. */
  busy: boolean
  failure: AssistantsFailure | null
}

/** Reads assistants from the Host again after every change. */
export class AssistantsController {
  /** Observable page state. */
  readonly state = createSnapshotStore<AssistantsState>({ assistants: undefined, busy: false, failure: null })
  private reading = 0

  /** @param ctx - browser context carrying the `assistants` Remote. */
  constructor(private readonly ctx: Context) {}

  /**
   * Read the assistants; only the latest read publishes.
   * @returns completion after the answer.
   */
  async load(): Promise<void> {
    const reading = ++this.reading
    const result = await this.ctx.remote.assistants.list().catch(() => undefined)
    if (reading !== this.reading) return
    this.state.update((state) => {
      if (result?.ok === true) {
        state.assistants = result.value
        if (state.failure === 'load') state.failure = null
      } else state.failure = 'load'
    })
  }

  /** Read again if the page was ever opened. */
  refresh(): void {
    if (this.reading > 0) void this.load()
  }

  /**
   * Add an assistant or replace one's content.
   * @param request - the assistant.
   * @returns whether the Host stored it.
   */
  save(request: AssistantSaveRequest): Promise<boolean> {
    return this.change(async () => {
      const result = await this.ctx.remote.assistants.save(request)
      if (result.ok) return null
      const details = result.error.details as { reason?: unknown } | undefined
      return details?.reason === 'full' ? 'full' : 'save'
    }, 'save')
  }

  /**
   * Delete one assistant.
   * @param id - the assistant's id.
   * @returns whether the Host deleted it.
   */
  remove(id: string): Promise<boolean> {
    return this.change(async () => (await this.ctx.remote.assistants.delete(id)).ok ? null : 'delete', 'delete')
  }

  private async change(send: () => Promise<AssistantsFailure | null>, broken: AssistantsFailure): Promise<boolean> {
    if (this.state.getSnapshot().busy) return false
    this.state.update((state) => { state.busy = true; state.failure = null })
    const failure = await send().catch(() => broken)
    await this.load()
    this.state.update((state) => { state.busy = false; state.failure = failure ?? state.failure })
    return failure === null
  }
}
