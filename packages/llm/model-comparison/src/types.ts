/** One question, asked of one model at a time. */
import type { TokenUsage } from '@deepseek-ai/dsh-llm/types'

/** Longest question, in characters. */
export const MAX_QUESTION_CHARS = 100_000

/** A question for one model. */
export interface ComparisonRequest {
  readonly provider: string
  readonly model: string
  /** The question, at most {@link MAX_QUESTION_CHARS} characters. */
  readonly question: string
}

/** Progress of one answer; `done` or `failed` is the last frame. */
export type ComparisonFrame =
  | { readonly type: 'thinking' }
  | { readonly type: 'text'; readonly text: string }
  | {
    readonly type: 'done'
    readonly durationMs: number
    /** Whether the model stopped at its output limit. */
    readonly truncated: boolean
    readonly usage?: TokenUsage
    /** Estimated cost in US dollars; absent without a known price. */
    readonly usd?: number
  }
  | { readonly type: 'failed'; readonly message: string; readonly code: string }
