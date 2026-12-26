/** One question per call: the request sent, progress frames, failures, and the spending limit. */
import { Context } from '@deepseek-ai/cordis'
import { LlmError } from '@deepseek-ai/dsh-llm'
import { expect, it, onTestFinished, vi } from 'vitest'
import ModelComparison from '../src/index.ts'
import type { ComparisonFrame } from '../src/types.ts'

const REQUEST = { provider: 'p', model: 'm', question: 'Why?' }

async function mount(chunks: unknown[], spending?: { admit?: () => Promise<void>; charge?: () => Promise<number | undefined> }) {
  const ctx = new Context()
  onTestFinished(() => ctx.fiber.dispose())
  const stream = vi.fn(async function* () { yield* chunks })
  ctx.provide('llm', { stream } as never)
  if (spending !== undefined) ctx.provide('spending', { admit: async () => {}, charge: async () => undefined, ...spending } as never)
  await ctx.plugin(ModelComparison).await()
  return {
    stream,
    async ask(request = REQUEST): Promise<ComparisonFrame[]> {
      const frames: ComparisonFrame[] = []
      for await (const frame of ctx.modelComparison.answer(request, new AbortController().signal)) frames.push(frame)
      return frames
    },
  }
}

const USAGE = { inputTokens: 1, outputTokens: 2 }

it('sends only the question and reports thinking, text, usage and cost', async () => {
  const charge = vi.fn(async () => 0.5)
  const { stream, ask } = await mount([
    { type: 'reasoning-delta', index: 0, text: 'a' }, { type: 'reasoning-delta', index: 0, text: 'b' },
    { type: 'text-delta', index: 1, text: 'Because.' }, { type: 'usage', usage: USAGE },
    { type: 'finish', reason: { kind: 'max-tokens' } },
  ], { charge })
  expect(await ask()).toEqual([
    { type: 'thinking' }, { type: 'text', text: 'Because.' },
    { type: 'done', durationMs: expect.any(Number) as number, truncated: true, usage: USAGE, usd: 0.5 },
  ])
  expect(stream).toHaveBeenCalledWith({
    provider: 'p', model: 'm', purpose: 'model-comparison', signal: expect.any(AbortSignal) as AbortSignal,
    messages: [{ role: 'user', content: [{ type: 'text', text: 'Why?' }] }],
  })
  expect(charge).toHaveBeenCalledOnce()
})

it('works without cost control and reports provider failures', async () => {
  const done = await mount([{ type: 'finish', reason: { kind: 'stop' } }])
  expect(await done.ask()).toEqual([{ type: 'done', durationMs: expect.any(Number) as number, truncated: false }])
  const failing = await mount([{ type: 'finish', reason: { kind: 'error', failure: { message: 'No key', code: 'AUTH' } } }])
  expect(await failing.ask()).toEqual([{ type: 'failed', message: 'No key', code: 'AUTH' }])
})

it('sends nothing for an empty question or a reached limit', async () => {
  const { stream, ask } = await mount([], { admit: async () => { throw new LlmError('Limit reached', 'SPENDING_LIMIT') } })
  expect(await ask({ ...REQUEST, question: '  ' })).toMatchObject([{ type: 'failed', code: 'INVALID_QUESTION' }])
  expect(await ask()).toEqual([{ type: 'failed', message: 'Limit reached', code: 'SPENDING_LIMIT' }])
  expect(stream).not.toHaveBeenCalled()
})
