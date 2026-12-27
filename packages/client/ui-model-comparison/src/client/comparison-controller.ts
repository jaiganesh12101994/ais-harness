/** The question, the chosen models, and their answers; kept while the page is closed. */
import type { Context } from '@deepseek-ai/cordis'
import { createSnapshotStore } from '@deepseek-ai/dsh-client-store'

/** Most models in one comparison. */
export const MAX_MODELS = 4

/** One chosen model. */
export interface ComparedModel {
  provider: string
  model: string
  /** Name shown above its answer. */
  name: string
}

/** Answer of one model. */
export interface ComparedAnswer extends ComparedModel {
  status: 'waiting' | 'thinking' | 'writing' | 'done' | 'stopped' | 'failed'
  text: string
  /** Failure text of the provider; absent when the connection broke. */
  error?: string
  durationMs?: number
  outputTokens?: number
  usd?: number
  truncated?: boolean
}

/** Page state. */
export interface ComparisonState {
  question: string
  models: ComparedModel[]
  /** The question the shown answers belong to. */
  asked: string
  answers: ComparedAnswer[]
}

/** Time between two updates of a growing answer, in milliseconds. */
const FLUSH_MS = 60

const same = (a: ComparedModel, b: ComparedModel): boolean => a.provider === b.provider && a.model === b.model

/** Asks every chosen model at once; each answer succeeds, fails or stops on its own. */
export class ComparisonController {
  /** Observable page state. */
  readonly state = createSnapshotStore<ComparisonState>({ question: '', models: [], asked: '', answers: [] })
  private run: AbortController | undefined

  /** @param ctx - browser context carrying the `modelComparison` Remote. */
  constructor(private readonly ctx: Context) {}

  /**
   * Edit the question the next comparison asks.
   * @param question - the edited question.
   */
  setQuestion(question: string): void {
    this.state.update((state) => { state.question = question })
  }

  /**
   * Choose a model for the next comparison, or stop using it.
   * @param model - the model to add, or to remove when it is chosen; a fifth model is ignored.
   */
  toggle(model: ComparedModel): void {
    this.state.update((state) => {
      const index = state.models.findIndex(chosen => same(chosen, model))
      if (index >= 0) state.models.splice(index, 1)
      else if (state.models.length < MAX_MODELS) state.models.push({ ...model })
    })
  }

  /** Replace the shown answers by new ones to the current question. */
  ask(): void {
    this.stop()
    const run = new AbortController()
    this.run = run
    const { question, models } = this.state.getSnapshot()
    this.state.update((state) => {
      state.asked = question
      state.answers = models.map(model => ({ ...model, status: 'waiting', text: '' }))
    })
    models.forEach((model, index) => { void this.answer(model, index, question, run.signal) })
  }

  /** Stop every unfinished answer and keep its text. */
  stop(): void {
    if (this.run === undefined) return
    this.run.abort()
    this.run = undefined
    this.state.update((state) => {
      for (const answer of state.answers) {
        if (answer.status === 'waiting' || answer.status === 'thinking' || answer.status === 'writing') answer.status = 'stopped'
      }
    })
  }

  private async answer({ provider, model }: ComparedModel, index: number, question: string, signal: AbortSignal): Promise<void> {
    const change = (edit: (answer: ComparedAnswer) => void): void => {
      if (signal.aborted) return
      this.state.update((state) => {
        const answer = state.answers[index]
        if (answer !== undefined) edit(answer)
      })
    }
    let buffered = ''
    let timer: ReturnType<typeof setTimeout> | undefined
    const flush = (): void => {
      clearTimeout(timer)
      timer = undefined
      if (buffered === '') return
      const text = buffered
      buffered = ''
      change((answer) => { answer.status = 'writing'; answer.text += text })
    }
    let settled = false
    try {
      for await (const frame of this.ctx.remote.modelComparison.answer({ provider, model, question }, signal)) {
        if (frame.type === 'text') {
          buffered += frame.text
          timer ??= setTimeout(flush, FLUSH_MS)
        } else if (frame.type === 'thinking') change((answer) => { answer.status = 'thinking' })
        else {
          settled = true
          flush()
          change((answer) => {
            if (frame.type === 'failed') {
              answer.status = 'failed'
              answer.error = frame.message
              return
            }
            answer.status = 'done'
            answer.durationMs = frame.durationMs
            answer.truncated = frame.truncated
            if (frame.usage !== undefined) answer.outputTokens = frame.usage.outputTokens
            if (frame.usd !== undefined) answer.usd = frame.usd
          })
        }
      }
    } catch (error: unknown) {
      if (!signal.aborted) console.warn('model comparison failed:', error)
    }
    flush()
    if (!settled) change((answer) => { answer.status = 'failed' })
  }
}
