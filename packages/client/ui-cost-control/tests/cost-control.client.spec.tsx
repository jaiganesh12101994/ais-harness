// @vitest-environment jsdom
/** The chat cost and the spending card: amounts, limits, and failures. */
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import type { ComponentType } from 'react'
import { afterEach, expect, it, vi } from 'vitest'
import type {} from '../src/client/index.ts'
import { CostPill, type CostPillProps } from '../src/client/CostPill.tsx'
import { en } from '../src/client/locales.ts'
import { formatCost } from '../src/client/money.ts'
import { SpendingCard, type SpendingCardProps } from '../src/client/SpendingCard.tsx'
import type { SpendingState } from '../src/client/spending-controller.ts'
import { apply as hostApply } from '../src/index.ts'

afterEach(cleanup)
const t = ((key: keyof typeof en, params?: Record<string, string>) =>
  en[key].replace(/\{(\w+)\}/g, (_match, name: string) => params?.[name] ?? '')) as SpendingCardProps['t']

function showCard(spending: SpendingState, limits = { chatLimit: 0, monthLimit: 20 }) {
  const setLimit = vi.fn(async () => true)
  const load = vi.fn(async () => {})
  const Card = SpendingCard as ComponentType<Partial<SpendingCardProps>>
  render(<Card t={t} load={load} setLimit={setLimit}
    useSettings={((select: (state: unknown) => unknown) => select({ status: 'ready', writable: true, value: limits })) as never}
    useSpending={((select: (state: SpendingState) => unknown) => select(spending)) as never} />)
  return { setLimit, load }
}

it('formats amounts below a cent without rounding them to zero', () => {
  expect(hostApply).not.toThrow()
  expect([0, 0.004, 0.126, 12].map(formatCost)).toEqual(['$0.00', '<$0.01', '$0.13', '$12.00'])
})

it('shows the chat cost only once there is one, and marks an incomplete one', () => {
  const Pill = CostPill as never as ComponentType<Partial<CostPillProps>>
  const show = (cost: unknown) => render(<Pill t={t as CostPillProps['t']} useProjection={(() => cost) as never} />)
  show(undefined)
  show({ usd: 0, partial: true })
  expect(screen.queryByText(/\$/)).toBeNull()
  show({ usd: 0.5, partial: false })
  expect(screen.getByLabelText('Estimated cost of this chat: $0.50').textContent).toBe('$0.50')
  cleanup()
  show({ usd: 0.5, partial: true })
  expect(screen.getByText('$0.50+')).toBeDefined()
})

it('lists the month and reports a failed read', () => {
  const { load } = showCard({ month: { month: '2026-12', usd: 3, models: [{ provider: 'p', model: 'm', usd: 3 }] }, failed: true })
  expect(load).toHaveBeenCalledOnce()
  expect(screen.getByText('p/m')).toBeDefined()
  expect(screen.getByRole('alert').textContent).toBe(en.loadFailed)
})

it('saves, removes, and rejects limits', async () => {
  const { setLimit } = showCard({ month: undefined, failed: false })
  const chat = screen.getByLabelText<HTMLInputElement>(en.chatLimit)
  const month = screen.getByLabelText<HTMLInputElement>(en.monthLimit)
  expect([chat.value, month.value]).toEqual(['', '20'])
  fireEvent.change(chat, { target: { value: 'abc' } })
  fireEvent.blur(chat)
  expect(screen.getByRole('alert').textContent).toBe(en.invalid)
  expect(setLimit).not.toHaveBeenCalled()
  fireEvent.change(chat, { target: { value: '$2,50' } })
  fireEvent.keyDown(chat, { key: 'Enter' })
  await waitFor(() => { expect(setLimit).toHaveBeenCalledWith('chatLimit', 2.5) })
  setLimit.mockResolvedValueOnce(false)
  fireEvent.change(month, { target: { value: '' } })
  fireEvent.blur(month)
  await waitFor(() => { expect(setLimit).toHaveBeenCalledWith('monthLimit', 0) })
  expect((await screen.findByRole('alert')).textContent).toBe(en.saveFailed)
})
