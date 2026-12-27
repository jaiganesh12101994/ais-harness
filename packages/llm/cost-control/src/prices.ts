/** Published prices of providers whose adapter reports none. */
import type { LlmModelPricing } from '@deepseek-ai/dsh-llm/types'

/**
 * DeepSeek's published prices in US dollars per million tokens, by `provider/model`. They are code
 * rather than bundle configuration because saving a spending limit writes the whole configuration
 * into the user's profile, which would keep these prices when a later release changes them.
 */
export const PUBLISHED_PRICES: Readonly<Record<string, LlmModelPricing>> = {
  'deepseek-official/deepseek-flash': { input: 0.3, output: 1.2, cacheRead: 0.006, cacheWrite: 0 },
  'deepseek-official/deepseek-v4-pro': { input: 1.32, output: 3.96, cacheRead: 0.044, cacheWrite: 0 },
}
