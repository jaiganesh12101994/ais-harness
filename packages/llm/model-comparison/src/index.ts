/**
 * Model comparison: asks one model a question outside any conversation, so a page can show several answers side by side.
 * @module @deepseek-ai/dsh-model-comparison
 */
import { Context } from '@deepseek-ai/cordis'
import type {} from '@deepseek-ai/dsh-cost-control'
import { LlmError } from '@deepseek-ai/dsh-llm'
import type { TokenUsage } from '@deepseek-ai/dsh-llm/types'
import { Remote, TypertRemoteService } from '@deepseek-ai/dsh-typert-protocol'
import z from '@deepseek-ai/schemastery'
import { MAX_QUESTION_CHARS, type ComparisonFrame, type ComparisonRequest } from './types.ts'

export type * from './types.ts'

declare module '@deepseek-ai/cordis' {
  interface Context {
    modelComparison: ModelComparison
  }
}

declare module '@deepseek-ai/dsh-llm' {
  interface LlmRequestPurposeMap {
    'model-comparison': true
  }
}

/** Streams the answer of one model to one question, without tools, history or project instructions. */
export class ModelComparison extends TypertRemoteService {
  static inject = ['llm']

  static Config = z.object({})

  constructor(ctx: Context) {
    super(ctx, 'modelComparison')
  }

  /**
   * Ask one model. The provider receives only the question; reasoning is reported, not shown.
   * @param request - the model and the question.
   * @param signal - cancellation owned by the Remote stream carrier; it stops the request.
   * @returns progress frames; a provider failure or a reached spending limit is a `failed` frame.
   */
  @Remote({ mode: 'stream' })
  async *answer(request: ComparisonRequest, signal: AbortSignal): AsyncIterable<ComparisonFrame> {
    const { provider, model, question } = request
    if (question.trim() === '' || question.length > MAX_QUESTION_CHARS) {
      yield { type: 'failed', code: 'INVALID_QUESTION', message: `The question must have 1 to ${MAX_QUESTION_CHARS} characters.` }
      return
    }
    const spending = this.ctx.get('spending')
    const startedAt = performance.now()
    let usage: TokenUsage | undefined
    let thinking = false
    let settled = false
    try {
      await spending?.admit({ provider, model }, signal)
      const stream = this.ctx.llm.stream({
        provider, model, signal, purpose: 'model-comparison',
        messages: [{ role: 'user', content: [{ type: 'text', text: question }] }],
      })
      for await (const chunk of stream) {
        if (chunk.type === 'usage') usage = chunk.usage
        else if (chunk.type === 'text-delta') yield { type: 'text', text: chunk.text }
        else if (chunk.type === 'reasoning-delta' && !thinking) {
          thinking = true
          yield { type: 'thinking' }
        } else if (chunk.type === 'finish') {
          const durationMs = Math.round(performance.now() - startedAt)
          const usd = usage === undefined ? undefined : await spending?.charge({ provider, model }, usage)
          settled = true
          const { reason } = chunk
          if (reason.kind === 'error' || reason.kind === 'aborted') {
            yield { type: 'failed', message: reason.failure.message, code: reason.failure.code }
          } else {
            yield {
              type: 'done', durationMs, truncated: reason.kind === 'max-tokens',
              ...usage === undefined ? {} : { usage },
              ...usd === undefined ? {} : { usd },
            }
          }
        }
      }
    } catch (error: unknown) {
      if (signal.aborted || !(error instanceof LlmError)) throw error
      settled = true
      yield { type: 'failed', message: error.message, code: error.code }
    } finally {
      // A stopped answer is billed for what it already used.
      if (!settled && usage !== undefined) await spending?.charge({ provider, model }, usage)
    }
  }
}

export default ModelComparison
