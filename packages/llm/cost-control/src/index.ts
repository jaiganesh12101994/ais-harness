/**
 * Cost control: estimated cost of each conversation and month, and spending limits checked before every request.
 * @module @deepseek-ai/dsh-cost-control
 */
import { Context, Service } from '@deepseek-ai/cordis'
import type { Volatile } from '@deepseek-ai/cordis'
import type { Agent } from '@deepseek-ai/dsh-agent'
import { dshPath } from '@deepseek-ai/dsh-home-paths'
import { LlmError } from '@deepseek-ai/dsh-llm'
import type { LlmModelPricing, LlmTokenRates, TokenUsage } from '@deepseek-ai/dsh-llm/types'
import type { ProjectionHandle } from '@deepseek-ai/dsh-session-projection'
import { Remote, TypertRemoteService } from '@deepseek-ai/dsh-typert-protocol'
import z from '@deepseek-ai/schemastery'
import { chargeOf, costOf, routeKey, sessionCostProjection, type Route, type SessionCostState } from './cost.ts'
import { PUBLISHED_PRICES } from './prices.ts'
import { monthOf, SpendingFile } from './spending-file.ts'
import type { MonthlySpending } from './types.ts'

export type * from './types.ts'

declare module '@deepseek-ai/cordis' {
  interface Context {
    spending: Spending
  }
}

/** Cost control settings. Amounts are US dollars. */
export interface Config {
  /** Most one conversation may cost; 0 sets no limit. */
  chatLimit: Volatile<number>
  /** Most all conversations may cost in one calendar month; 0 sets no limit. */
  monthLimit: Volatile<number>
  /** Prices per million tokens for models whose provider publishes none here, or that replace the published ones. */
  prices: (Route & LlmTokenRates)[]
}

const dollars = (usd: number): string => `$${usd.toFixed(2)}`

/** Owns the monthly totals file, the `sessionCost` projection, and the spending limits. */
export class Spending extends TypertRemoteService {
  static inject = ['agents', 'llm', 'sessionProjections']

  static Config = z.object({
    chatLimit: z.number().min(0).default(0).volatile(),
    monthLimit: z.number().min(0).default(0).volatile(),
    prices: z.array(z.object({
      provider: z.string().min(1).required(),
      model: z.string().min(1).required(),
      input: z.number().min(0).required(),
      output: z.number().min(0).required(),
      cacheRead: z.number().min(0).default(0),
      cacheWrite: z.number().min(0).default(0),
    })).default([]),
  })

  private readonly file = new SpendingFile(dshPath('data', 'spending', 'months.json'))
  private costs!: ProjectionHandle<SessionCostState>
  /** Costs not yet written, and the write that takes them. */
  private pending: (Route & { usd: number })[] = []
  private writing: Promise<void> = Promise.resolve()

  constructor(ctx: Context, private readonly config: Config) {
    super(ctx, 'spending')
  }

  protected async [Service.init](): Promise<void> {
    this.costs = await this.ctx.sessionProjections.register(sessionCostProjection)
    this.ctx.on('session/event', (session, event) => {
      const charge = chargeOf(this.costs.stateOf(session), event)
      if (charge?.usd === undefined || charge.usd === 0) return
      this.collect({ provider: charge.provider, model: charge.model, usd: charge.usd })
    })
    // Runs before compaction, so a conversation over its limit pays for no summary either.
    this.ctx.on('agent/pre-step', async ({ agent, modelSelection, signal }, next) => {
      const pricing = await this.priceOf(modelSelection, signal)
      signal.throwIfAborted()
      this.recordPrice(agent, modelSelection, pricing)
      if (pricing !== undefined) await this.checkLimits(agent)
      return next()
    }, { prepend: true })
    this.ctx.effect(() => () => this.writing, 'cost-control: pending totals')
  }

  /**
   * Read the estimated cost of the current calendar month on this computer.
   * @returns the total and the cost of each model.
   */
  @Remote
  async month(): Promise<MonthlySpending> {
    await this.writing
    return this.file.month(monthOf(new Date()))
  }

  /**
   * Check the monthly limit before a request that belongs to no conversation.
   * @param route - provider and model of the request.
   * @param signal - cancels the price lookup.
   * @throws {LlmError} `SPENDING_LIMIT` when the model has a price and the month reached its limit.
   */
  async admit(route: Route, signal: AbortSignal): Promise<void> {
    if (await this.priceOf(route, signal) !== undefined) await this.checkMonth()
  }

  /**
   * Add a finished request that belongs to no conversation to the month.
   * @param route - provider and model that served it.
   * @param usage - tokens the provider reported.
   * @returns its estimated cost in US dollars, or undefined without a known price.
   */
  async charge(route: Route, usage: TokenUsage): Promise<number | undefined> {
    const pricing = await this.priceOf(route)
    if (pricing === undefined) return undefined
    const usd = costOf(usage, pricing)
    if (usd > 0) this.collect({ provider: route.provider, model: route.model, usd })
    return usd
  }

  private collect(cost: Route & { usd: number }): void {
    this.pending.push(cost)
    if (this.pending.length === 1) this.writing = this.writing.then(() => this.write())
  }

  /** Write every collected cost at once. */
  private async write(): Promise<void> {
    const costs = this.pending
    this.pending = []
    try {
      await this.file.add(monthOf(new Date()), costs)
    } catch (error: unknown) {
      this.ctx.logger.warn('cost-control: the monthly total could not be saved; it misses the latest cost')
      this.ctx.logger.warn(error)
      return
    }
    this.announce()
  }

  private announce(): void {
    for (const listener of this.ctx.events.dispatch('emit', ['spending/changed'])) {
      const warn = (error: unknown): void => {
        this.ctx.logger.warn('cost-control: a spending/changed listener failed')
        this.ctx.logger.warn(error)
      }
      try {
        const returned: unknown = listener()
        void Promise.resolve(returned).catch(warn)
      } catch (error: unknown) {
        warn(error)
      }
    }
  }

  /** Price from the settings, else the published or provider-reported one; a failed lookup means no known price. */
  private async priceOf(route: Route, signal?: AbortSignal): Promise<LlmModelPricing | undefined> {
    const own = this.config.prices.find(entry => routeKey(entry) === routeKey(route))
    if (own !== undefined) {
      const { input, output, cacheRead, cacheWrite } = own
      return { input, output, cacheRead, cacheWrite }
    }
    const published = PUBLISHED_PRICES[`${route.provider}/${route.model}`]
    if (published !== undefined) return published
    try {
      return (await this.ctx.llm.resolveModelInfo(route.provider, route.model, signal)).pricing
    } catch {
      // The request itself reports an unusable model; here it only has no price.
      return undefined
    }
  }

  private recordPrice(agent: Agent, { provider, model }: Route, pricing: LlmModelPricing | undefined): void {
    const recorded = this.costs.stateOf(agent.session).prices[routeKey({ provider, model })]
    if (JSON.stringify(recorded) === JSON.stringify(pricing)) return
    agent.session.append('cost/price', { provider, model, pricing: pricing ?? null })
  }

  /** Refuse the next request of a priced model once a limit is reached. */
  private async checkLimits(agent: Agent): Promise<void> {
    const chatLimit = this.config.chatLimit.get()
    const { usd } = this.costs.stateOf(agent.session)
    if (chatLimit > 0 && usd >= chatLimit) {
      throw new LlmError(
        `This chat has cost about ${dollars(usd)} and reached its limit of ${dollars(chatLimit)}. `
        + 'Raise or remove the limit under Settings > Models > Spending, or choose a model without a price, then send again.',
        'SPENDING_LIMIT',
      )
    }
    await this.checkMonth()
  }

  private async checkMonth(): Promise<void> {
    const monthLimit = this.config.monthLimit.get()
    if (monthLimit === 0) return
    const month = await this.month()
    if (month.usd < monthLimit) return
    throw new LlmError(
      `This month's chats have cost about ${dollars(month.usd)} and reached the limit of ${dollars(monthLimit)}. `
      + 'Raise or remove the limit under Settings > Models > Spending, or choose a model without a price, then send again.',
      'SPENDING_LIMIT',
    )
  }
}

export default Spending
