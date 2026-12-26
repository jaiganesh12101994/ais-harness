/** Models page card with this month's cost and the two spending limits. */
import { useCallback, useEffect, useId, useState, type ChangeEvent, type KeyboardEvent } from 'react'
import type { ObservableSnapshot } from '@deepseek-ai/dsh-client-store'
import { Input } from '@deepseek-ai/dsh-client-ui-primitives/client'
import type { ConfigFormSnapshot } from '@deepseek-ai/dsh-client-ui-settings/client'
import type {} from '@deepseek-ai/dsh-client-ui-settings-models/client'
import type { InjectFace, PropsLocale, PropsRuntime } from '@deepseek-ai/dsh-client-ui-slots/client'
import css from './CostControl.module.css'
import { formatCost } from './money.ts'
import type { SpendingState } from './spending-controller.ts'

/** Host settings the card edits; 0 sets no limit. */
export interface SpendingSettings {
  chatLimit: number
  monthLimit: number
}

/** State and actions supplied by the plugin. */
export interface SpendingCardInjected {
  hooks: {
    settings: ObservableSnapshot<ConfigFormSnapshot<SpendingSettings>>
    spending: ObservableSnapshot<SpendingState>
  }
  load(): Promise<void>
  setLimit(limit: keyof SpendingSettings, usd: number): Promise<boolean>
}

/** Props of {@link SpendingCard}. */
export type SpendingCardProps =
  PropsRuntime<'settings.models.footer'> & PropsLocale<'costControl'> & InjectFace<SpendingCardInjected>

/**
 * Render the card.
 * @param props - monthly cost, settings, actions and copy.
 * @returns the card.
 */
export function SpendingCard({ useSettings, useSpending, load, setLimit, t }: SpendingCardProps) {
  const settings = useSettings(state => state)
  const { month, failed } = useSpending(state => state)
  const titleId = useId()
  useEffect(() => { void load() }, [load])
  const disabled = settings.status !== 'ready' || !settings.writable
  return <section className={css.card} aria-labelledby={titleId}>
    <div>
      <h3 id={titleId} className={css.title}>{t('title')}</h3>
      <p className={css.hint}>{t('hint')}</p>
    </div>
    {failed ? <p className={css.error} role="alert">{t('loadFailed')}</p> : null}
    {month === undefined ? null : <div className={css.row}>
      <span>{t('thisMonth')}</span>
      <strong className={css.amount}>{formatCost(month.usd)}</strong>
    </div>}
    {month === undefined || month.models.length === 0 ? null : <ul className={css.models}>
      {month.models.map(model => <li key={JSON.stringify([model.provider, model.model])} className={css.model}>
        <span>{`${model.provider}/${model.model}`}</span>
        <span className={css.amount}>{formatCost(model.usd)}</span>
      </li>)}
    </ul>}
    <LimitRow limit="chatLimit" value={settings.value?.chatLimit ?? 0} disabled={disabled} setLimit={setLimit} t={t} />
    <LimitRow limit="monthLimit" value={settings.value?.monthLimit ?? 0} disabled={disabled} setLimit={setLimit} t={t} />
  </section>
}

/** One limit, saved when the field loses focus or on Enter; an empty field removes the limit. */
function LimitRow({ limit, value, disabled, setLimit, t }: Pick<SpendingCardProps, 'setLimit' | 't'> & {
  limit: keyof SpendingSettings
  value: number
  disabled: boolean
}) {
  const [draft, setDraft] = useState<string | null>(null)
  const [error, setError] = useState<'invalid' | 'saveFailed' | null>(null)
  const id = useId()
  const change = useCallback((event: ChangeEvent<HTMLInputElement>) => { setDraft(event.target.value) }, [])
  const save = useCallback(() => {
    if (draft === null) return
    const usd = draft.trim() === '' ? 0 : Number(draft.trim().replace(/^\$/, '').replace(',', '.'))
    if (!Number.isFinite(usd) || usd < 0) {
      setError('invalid')
      return
    }
    setError(null)
    if (usd === value) {
      setDraft(null)
      return
    }
    void setLimit(limit, usd).catch(() => false).then((saved) => {
      if (saved) setDraft(null)
      else setError('saveFailed')
    })
  }, [draft, limit, setLimit, value])
  const onKeyDown = useCallback((event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Enter' && !event.nativeEvent.isComposing) save()
  }, [save])
  return <div>
    <div className={css.row}>
      <label htmlFor={id}>{t(limit)}</label>
      <Input id={id} inputMode="decimal" autoComplete="off" placeholder={t('noLimit')} disabled={disabled}
        value={draft ?? (value === 0 ? '' : String(value))} aria-invalid={error === 'invalid'}
        onChange={change} onBlur={save} onKeyDown={onKeyDown} />
    </div>
    {error === null ? null : <p className={css.error} role="alert">{t(error)}</p>}
  </div>
}
