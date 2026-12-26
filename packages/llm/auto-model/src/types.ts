/** Durable record of which model a chat's automatic choice uses. */
import type { ModelSelection } from '@deepseek-ai/dsh-agent/types'

/** One provider route without generation controls. */
export interface ModelRoute {
  /** Registered provider route. */
  provider: string
  /** Provider-owned model id. */
  model: string
}

/**
 * Why a chat uses its quick or main model: a new chat started, the quick model handed over, the message was long
 * or carried an attachment, the task took many steps, the previous turn failed, or the feature was turned off.
 */
export type AutoModelReason = 'new-chat' | 'handover' | 'input' | 'steps' | 'failure' | 'off'

declare module '@deepseek-ai/dsh-session/types' {
  interface SessionEventMap {
    /**
     * Automatic model choice moved this chat to its quick or main model. Log-only: it never enters derived model
     * history. The matching `model/selection` event follows.
     */
    'auto-model/route': {
      to: 'quick' | 'main'
      /** Quick model of this chat. */
      quick: ModelRoute
      /** Model the user chose for this chat. */
      main: ModelSelection
      reason: AutoModelReason
    }
  }
}
