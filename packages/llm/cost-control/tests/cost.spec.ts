/** Prices, the Session cost fold, and the monthly totals file. */
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { expect, it, onTestFinished } from 'vitest'
import type { SessionEvent } from '@deepseek-ai/dsh-session'
import { chargeOf, costOf, sessionCostProjection, type SessionCostState } from '../src/cost.ts'
import { monthOf, SpendingFile } from '../src/spending-file.ts'

const PRICE = { input: 1, output: 10, cacheRead: 0.1, cacheWrite: 2 }
const event = (type: string, data: unknown): SessionEvent => ({ type, data }) as never
const answer = (model: string, inputTokens: number, outputTokens: number): SessionEvent => event('assistant/message', {
  message: { source: { provider: 'p', model } }, stream: [], usage: { inputTokens, outputTokens },
})
const fold = (events: SessionEvent[], state: SessionCostState = sessionCostProjection.init()): SessionCostState =>
  events.reduce<SessionCostState>((current, next) => sessionCostProjection.apply(current, next), state)

it('prices every token bucket and applies the highest exceeded tier to the whole request', () => {
  const usage = { inputTokens: 1_000_000, outputTokens: 100_000, cacheReadTokens: 1_000_000, cacheWriteTokens: 500_000 }
  expect(costOf(usage, PRICE)).toBeCloseTo(1 + 1 + 0.1 + 1)
  const tiers = [{ ...PRICE, input: 4, inputTokensAbove: 400_000 }, { ...PRICE, input: 2, inputTokensAbove: 200_000 }]
  expect(costOf({ inputTokens: 200_000, outputTokens: 0 }, { ...PRICE, tiers })).toBeCloseTo(0.2)
  expect(costOf({ inputTokens: 300_000, outputTokens: 0 }, { ...PRICE, tiers })).toBeCloseTo(0.6)
  expect(costOf({ inputTokens: 500_000, outputTokens: 0 }, { ...PRICE, tiers })).toBeCloseTo(2)
})

it('keeps past costs when a price changes and marks requests without a price', () => {
  const first = fold([event('cost/price', { provider: 'p', model: 'm', pricing: PRICE }), answer('m', 1_000_000, 0)])
  expect(sessionCostProjection.wire.view(first)).toEqual({ usd: 1, partial: false })
  const later = fold([event('cost/price', { provider: 'p', model: 'm', pricing: { ...PRICE, input: 5 } }), answer('m', 1_000_000, 0)], first)
  expect(later.usd).toBeCloseTo(6)
  const unpriced = fold([event('cost/price', { provider: 'p', model: 'm', pricing: null }), answer('m', 1_000_000, 0)], later)
  expect(sessionCostProjection.wire.view(unpriced)).toEqual({ usd: later.usd, partial: true })
})

it('prices a discarded attempt at the route of its request and ignores other events', () => {
  const state = fold([
    event('cost/price', { provider: 'p', model: 'm', pricing: PRICE }),
    event('request/header', { header: { config: { provider: 'p', model: 'm' } } }),
  ])
  const attempt = event('assistant/attempt', {
    turn: 1, step: 1, stream: [{ type: 'chunk', time: 1, chunk: { type: 'usage', usage: { inputTokens: 1_000_000, outputTokens: 0 } } }],
  })
  expect(chargeOf(state, attempt)).toEqual({ provider: 'p', model: 'm', usd: 1 })
  expect(chargeOf(state, event('turn/start', { turn: 1 }))).toBeUndefined()
})

it('adds up a month per model, keeps 24 months, and never overwrites an unreadable file', async () => {
  const folder = await mkdtemp(join(tmpdir(), 'cost-control-'))
  onTestFinished(() => rm(folder, { recursive: true, force: true }))
  const path = join(folder, 'spending', 'months.json')
  const file = new SpendingFile(path)
  expect(await file.month('2026-12')).toEqual({ month: '2026-12', usd: 0, models: [] })
  const cost = (model: string, usd: number) => ({ provider: 'p', model, usd })
  await Promise.all([file.add('2026-12', [cost('a', 1), cost('b', 2)]), file.add('2026-12', [cost('a', 3)])])
  expect(await file.month('2026-12')).toEqual({ month: '2026-12', usd: 6, models: [cost('a', 4), cost('b', 2)] })
  for (let month = 0; month < 25; month++) await file.add(monthOf(new Date(2027, month, 1)), [cost('a', 1)])
  expect((await file.month('2026-12')).usd).toBe(0)
  await writeFile(path, 'broken')
  await expect(file.add('2027-01', [cost('a', 1)])).rejects.toThrow('not a valid totals file')
  expect(await readFile(path, 'utf8')).toBe('broken')
})
