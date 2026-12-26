/** Cost arithmetic and the fold that prices a Session's requests. */
import { lastAssistantStreamChunk } from '@deepseek-ai/dsh-llm/assistant-stream'
import type { LlmModelPricing, TokenUsage } from '@deepseek-ai/dsh-llm/types'
import type { SessionEvent } from '@deepseek-ai/dsh-session'
import type { ProjectionDefinition } from '@deepseek-ai/dsh-session-projection'
import { z } from 'zod'
import type {} from '@deepseek-ai/dsh-compaction/types'
import type {} from './types.ts'

/** One provider/model pair. */
export interface Route {
  /** Provider route id. */
  readonly provider: string
  /** Model id on that route. */
  readonly model: string
}

/**
 * Key of one route in a price or cost record.
 * @param route - provider and model.
 * @returns a key that no other route shares.
 */
export const routeKey = ({ provider, model }: Route): string => JSON.stringify([provider, model])

/**
 * Price one request.
 * @param usage - tokens the provider reported.
 * @param pricing - prices of the route that served it.
 * @returns US dollars.
 */
export function costOf(usage: TokenUsage, pricing: LlmModelPricing): number {
  const { inputTokens, outputTokens, cacheReadTokens = 0, cacheWriteTokens = 0 } = usage
  const prompt = inputTokens + cacheReadTokens + cacheWriteTokens
  let rates: Omit<LlmModelPricing, 'tiers'> = pricing
  let size = -1
  for (const tier of pricing.tiers ?? []) {
    if (prompt > tier.inputTokensAbove && tier.inputTokensAbove > size) {
      rates = tier
      size = tier.inputTokensAbove
    }
  }
  return (inputTokens * rates.input + outputTokens * rates.output
    + cacheReadTokens * rates.cacheRead + cacheWriteTokens * rates.cacheWrite) / 1_000_000
}

const rates = { input: z.number(), output: z.number(), cacheRead: z.number(), cacheWrite: z.number() }
const pricingSchema = z.object({
  ...rates, tiers: z.array(z.object({ ...rates, inputTokensAbove: z.number() })).readonly().exactOptional(),
})

const stateSchema = z.object({
  usd: z.number().nonnegative(),
  partial: z.boolean(),
  prices: z.record(z.string(), pricingSchema),
  /** Route of the latest request header; a discarded attempt names no route itself. */
  route: z.object({ provider: z.string(), model: z.string() }).nullable(),
})

/** Fold state of one Session's cost. */
export type SessionCostState = z.infer<typeof stateSchema>

/**
 * Find the billed request that one event reports.
 * @param state - state before or after the event; a request event changes neither prices nor route.
 * @param event - Session event.
 * @returns the route, its tokens and its cost (absent without a price), or undefined for other events.
 */
export function chargeOf(state: SessionCostState, event: SessionEvent): (Route & { usd?: number }) | undefined {
  let route: Route | null = state.route
  let usage: TokenUsage | undefined
  if (event.type === 'assistant/message') {
    route = event.data.message.source
    usage = event.data.usage ?? lastAssistantStreamChunk(event.data.stream, 'usage')?.usage
  } else if (event.type === 'assistant/attempt') {
    usage = lastAssistantStreamChunk(event.data.stream, 'usage')?.usage
  } else if (event.type === 'compaction/summary') {
    route = event.data
    usage = event.data.usage
  }
  if (usage === undefined || route === null) return undefined
  const { provider, model } = route
  const pricing = state.prices[routeKey(route)]
  return pricing === undefined ? { provider, model } : { provider, model, usd: costOf(usage, pricing) }
}

/** The `sessionCost` projection: every reported request, including discarded attempts and summaries, at its logged price. */
export const sessionCostProjection = {
  key: 'sessionCost',
  stateVersion: 1,
  stateSchema,
  init: () => ({ usd: 0, partial: false, prices: {}, route: null }),
  apply: (state, event) => {
    if (event.type === 'cost/price') {
      const { pricing } = event.data
      const { [routeKey(event.data)]: _previous, ...prices } = state.prices
      return { ...state, prices: pricing === null ? prices : { ...prices, [routeKey(event.data)]: pricing } }
    }
    if (event.type === 'request/header') {
      const { provider, model } = event.data.header.config
      if (state.route?.provider === provider && state.route.model === model) return state
      return { ...state, route: { provider, model } }
    }
    const charge = chargeOf(state, event)
    if (charge === undefined) return state
    if (charge.usd === undefined) return state.partial ? state : { ...state, partial: true }
    return charge.usd === 0 ? state : { ...state, usd: state.usd + charge.usd }
  },
  wire: {
    viewSchema: z.object({ usd: z.number().nonnegative(), partial: z.boolean() }),
    view: ({ usd, partial }) => ({ usd, partial }),
  },
} satisfies ProjectionDefinition<'sessionCost', SessionCostState>
