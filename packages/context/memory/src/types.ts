import type {} from '@deepseek-ai/cordis'
import type {} from '@deepseek-ai/dsh-typert-protocol'

declare module '@deepseek-ai/cordis' {
  interface Events {
    /**
     * A note was saved or removed through this process. Payload-free; consumers re-read `ctx.memories.list()`
     * (Remote `memories/list`). Fires after the file is replaced. Listener failures cannot veto the change.
     * @mode emit
     */
    'memory/changed'(): void
  }
}

declare module '@deepseek-ai/dsh-typert-protocol' {
  interface RemoteErrorDetailsMap {
    /** The note is empty or too long, names an unknown id, or would exceed the number of notes kept. */
    'memories/rejected': { readonly reason: 'empty' | 'too-long' | 'not-found' | 'full' }
  }
}

/** One saved note. */
export interface MemoryNote {
  /** Stable id, unique in the file. */
  readonly id: string
  /** The note, on one line. */
  readonly text: string
  /** Absolute folder the note belongs to; absent for a note that applies everywhere. */
  readonly project?: string
  /** Unix epoch milliseconds. */
  readonly createdAt: number
  /** Unix epoch milliseconds of the latest text change. */
  readonly updatedAt: number
}

/** A note to add, or the new text of an existing one. */
export interface MemorySaveRequest {
  /** Id of the note to replace; omitted adds a note. A replaced note keeps its project. */
  readonly id?: string
  readonly text: string
  /** Absolute folder a new note belongs to; omitted applies it everywhere. */
  readonly project?: string
}
