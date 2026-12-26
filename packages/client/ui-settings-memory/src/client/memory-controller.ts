/** The saved notes the page shows, and the changes it sends. */
import type { Context } from '@deepseek-ai/cordis'
import type { MemoryNote } from '@deepseek-ai/dsh-api-remotes/client'
import { createSnapshotStore } from '@deepseek-ai/dsh-client-store'

/** What went wrong in the last request. */
export type MemoryFailure = 'load' | 'save' | 'full' | 'remove'

/** Page state. */
export interface MemoryState {
  /** Notes in the order they were added; undefined until the first answer. */
  notes: readonly MemoryNote[] | undefined
  /** Whether a change is being sent. */
  busy: boolean
  failure: MemoryFailure | null
}

/** Reads notes from the Host again after every change, including changes made by a conversation. */
export class MemoryController {
  /** Observable page state. */
  readonly state = createSnapshotStore<MemoryState>({ notes: undefined, busy: false, failure: null })
  private reading = 0

  /** @param ctx - browser context carrying the `memories` Remote. */
  constructor(private readonly ctx: Context) {}

  /**
   * Read the notes; only the latest read publishes.
   * @returns completion after the answer.
   */
  async load(): Promise<void> {
    const reading = ++this.reading
    const result = await this.ctx.remote.memories.list().catch(() => undefined)
    if (reading !== this.reading) return
    this.state.update((state) => {
      if (result?.ok === true) {
        state.notes = result.value
        if (state.failure === 'load') state.failure = null
      } else state.failure = 'load'
    })
  }

  /** Read again if the page was ever opened. */
  refresh(): void {
    if (this.reading > 0) void this.load()
  }

  /**
   * Add a note for every project, or replace one's text.
   * @param text - the note.
   * @param id - the note to replace; omitted adds one.
   * @returns whether the Host stored it.
   */
  save(text: string, id?: string): Promise<boolean> {
    return this.change(async () => {
      const result = await this.ctx.remote.memories.save(id === undefined ? { text } : { text, id })
      if (result.ok) return null
      const details = result.error.details as { reason?: unknown } | undefined
      return details?.reason === 'full' ? 'full' : 'save'
    }, 'save')
  }

  /**
   * Remove one note.
   * @param id - the note's id.
   * @returns whether the Host removed it.
   */
  remove(id: string): Promise<boolean> {
    return this.change(async () => (await this.ctx.remote.memories.delete(id)).ok ? null : 'remove', 'remove')
  }

  private async change(send: () => Promise<MemoryFailure | null>, broken: MemoryFailure): Promise<boolean> {
    if (this.state.getSnapshot().busy) return false
    this.state.update((state) => { state.busy = true; state.failure = null })
    const failure = await send().catch(() => broken)
    await this.load()
    this.state.update((state) => { state.busy = false; state.failure = failure ?? state.failure })
    return failure === null
  }
}
