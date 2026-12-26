/** Durable price records, the cost of one Session, and the monthly total. */
import type {} from '@deepseek-ai/cordis'
import type { LlmModelPricing } from '@deepseek-ai/dsh-llm/types'

declare module '@deepseek-ai/cordis' {
  interface Events {
    /**
     * This process added a cost to the monthly total. Payload-free; consumers re-read `ctx.spending.month()` (Remote
     * `spending/month`). Fires after the file is replaced. Listener failures cannot veto the change.
     * @mode emit
     */
    'spending/changed'(): void
  }
}

declare module '@deepseek-ai/dsh-session/types' {
  interface SessionEventMap {
    /**
     * Price of one model route from the next request on; null when no price is known. Logged when it differs from the
     * route's previous record, so the cost of a Session does not change with later prices. It never enters derived
     * model history.
     */
    'cost/price': { provider: string; model: string; pricing: LlmModelPricing | null }
  }
}

declare module '@deepseek-ai/dsh-session-projection/types' {
  interface SessionProjectionMap {
    /** Estimated cost of every priced request in the Session. */
    sessionCost: SessionCostProjection
  }
}

/** Estimated cost of one Session. */
export interface SessionCostProjection {
  /** US dollars. */
  readonly usd: number
  /** Whether some requests used a model without a known price. */
  readonly partial: boolean
}

/** Estimated cost of one calendar month on this computer. */
export interface MonthlySpending {
  /** Local calendar month as `YYYY-MM`. */
  readonly month: string
  /** US dollars. */
  readonly usd: number
  /** Cost of each model, highest first. */
  readonly models: readonly { readonly provider: string; readonly model: string; readonly usd: number }[]
}
