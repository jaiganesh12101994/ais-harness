/** This month's cost as the Models page shows it. */
import type { Context } from '@deepseek-ai/cordis'
import type { MonthlySpending } from '@deepseek-ai/dsh-api-remotes/client'
import { createSnapshotStore } from '@deepseek-ai/dsh-client-store'

/** Card state. */
export interface SpendingState {
  /** Undefined until the first answer. */
  month: MonthlySpending | undefined
  /** Whether the latest read failed. */
  failed: boolean
}

/** Reads the monthly cost from the Host, and again after it changes. */
export class SpendingController {
  /** Observable card state. */
  readonly state = createSnapshotStore<SpendingState>({ month: undefined, failed: false })
  private reading = 0

  /** @param ctx - browser context carrying the `spending` Remote. */
  constructor(private readonly ctx: Context) {}

  /**
   * Read the month; only the latest read publishes.
   * @returns completion after the answer.
   */
  async load(): Promise<void> {
    const reading = ++this.reading
    const result = await this.ctx.remote.spending.month().catch(() => undefined)
    if (reading !== this.reading) return
    this.state.update((state) => {
      state.failed = result?.ok !== true
      if (result?.ok === true) state.month = { ...result.value, models: [...result.value.models] }
    })
  }

  /** Read again if the card was ever shown. */
  refresh(): void {
    if (this.reading > 0) void this.load()
  }
}
