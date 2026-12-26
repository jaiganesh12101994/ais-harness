/** Estimated cost of the open chat, below the composer. */
import { memo } from 'react'
import type {} from '@deepseek-ai/dsh-api-remotes/client'
import type {} from '@deepseek-ai/dsh-api-session-controller/client'
import type {} from '@deepseek-ai/dsh-client-ui-conversation/client'
import { Tooltip } from '@deepseek-ai/dsh-client-ui-primitives/client'
import type { PropsLocale, PropsRuntime } from '@deepseek-ai/dsh-client-ui-slots/client'
import css from './CostControl.module.css'
import { formatCost } from './money.ts'

/** Props of {@link CostPill}. */
export type CostPillProps = PropsRuntime<'conversation.composer.dock'> & PropsLocale<'costControl'>

/** Render the cost once the chat has any; a chat that only used models without a price shows nothing. */
export const CostPill = memo(function CostPill({ useProjection, t }: CostPillProps) {
  const cost = useProjection('sessionCost')
  if (cost === undefined || cost.usd === 0) return null
  const amount = formatCost(cost.usd)
  return <Tooltip label={cost.partial ? t('chatCostPartial') : t('chatCostHint')} side="top" portal delayMs={200} openOnClick>
    <span className={css.pill} data-composer-stat="cost" aria-label={t('chatCost', { amount })}>{cost.partial ? `${amount}+` : amount}</span>
  </Tooltip>
})
