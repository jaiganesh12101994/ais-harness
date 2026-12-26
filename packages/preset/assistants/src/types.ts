/** Assistants as clients read and change them. */
import type {} from '@deepseek-ai/cordis'
import type {} from '@deepseek-ai/dsh-typert-protocol'

declare module '@deepseek-ai/cordis' {
  interface Events {
    /**
     * An assistant was saved or deleted through this process. Payload-free; consumers re-read `ctx.assistants.list()`
     * (Remote `assistants/list`). Fires after new chats can use the change. Listener failures cannot veto it.
     * @mode emit
     */
    'assistants/changed'(): void
  }
}

declare module '@deepseek-ai/dsh-typert-protocol' {
  interface RemoteErrorDetailsMap {
    /** The assistant has an empty or overlong text, names an unknown id, or would exceed the number of assistants. */
    'assistants/rejected': { readonly reason: 'empty' | 'too-long' | 'not-found' | 'full' }
  }
}

/** Shipped preset whose tools an assistant has: `standard` for all of them, `chat` for web search and reading only. */
export type AssistantMode = 'standard' | 'chat'

/** Provider and model an assistant starts its chats on. */
export interface AssistantModel {
  readonly provider: string
  readonly model: string
}

/** One saved assistant. */
export interface Assistant {
  /** Stable id, which is also the id of its agent preset. */
  readonly id: string
  readonly name: string
  /** One sentence on what the assistant is for; empty when the user wrote none. */
  readonly description: string
  /** Text that replaces the opening line of its mode's system prompt. */
  readonly instructions: string
  readonly mode: AssistantMode
  /** Absent for the model that other new chats use. */
  readonly model?: AssistantModel
}

/** An assistant to add, or the new content of an existing one. */
export interface AssistantSaveRequest {
  /** Id of the assistant to replace; omitted adds one. */
  readonly id?: string
  readonly name: string
  readonly description: string
  readonly instructions: string
  readonly mode: AssistantMode
  readonly model?: AssistantModel
}
