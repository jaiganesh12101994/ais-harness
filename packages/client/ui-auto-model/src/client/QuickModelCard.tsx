/** Models page card that chooses the quick model of automatic model choice. */
import { useCallback, useId, useState } from 'react'
import type { ModelProviderGroup } from '@deepseek-ai/dsh-api-settings-controller/types'
import type { ObservableSnapshot } from '@deepseek-ai/dsh-client-store'
import type { ModelCatalogState } from '@deepseek-ai/dsh-client-ui-model-selection/client'
import { IconChevronDownOutlineRegular, Menu, type MenuEntry } from '@deepseek-ai/dsh-client-ui-primitives/client'
import type { ConfigFormSnapshot } from '@deepseek-ai/dsh-client-ui-settings/client'
import type {} from '@deepseek-ai/dsh-client-ui-settings-models/client'
import type { InjectFace, PropsLocale, PropsRuntime } from '@deepseek-ai/dsh-client-ui-slots/client'
import css from './AutoModel.module.css'

/** One provider and model pair. */
export interface ModelRoute {
  provider: string
  model: string
}

/** Host settings the controls edit. */
export interface AutoModelSettings {
  enabled: boolean
  model: ModelRoute | 'none'
}

/** State and actions supplied by the plugin. */
export interface QuickModelCardInjected {
  hooks: {
    settings: ObservableSnapshot<ConfigFormSnapshot<AutoModelSettings>>
    catalog: ObservableSnapshot<ModelCatalogState>
  }
  groups(groups: readonly ModelProviderGroup[]): readonly ModelProviderGroup[]
  /** Save the quick model; choosing one also turns automatic choice on. */
  choose(model: ModelRoute | 'none'): Promise<boolean>
}

/** Props of {@link QuickModelCard}. */
export type QuickModelCardProps =
  PropsRuntime<'settings.models.footer'> & PropsLocale<'autoModel'> & InjectFace<QuickModelCardInjected>

const keyOf = (model: ModelRoute | 'none'): string => typeof model === 'string' ? model : JSON.stringify([model.provider, model.model])

/**
 * Render the card.
 * @param props - settings, catalog, action and copy.
 * @returns the card.
 */
export function QuickModelCard({ useSettings, useCatalog, groups, choose, t }: QuickModelCardProps) {
  const settings = useSettings(state => state)
  const catalog = useCatalog(state => state.value)
  const [open, setOpen] = useState(false)
  const [saving, setSaving] = useState(false)
  const [failed, setFailed] = useState(false)
  const titleId = useId()
  const valueId = useId()
  const value = settings.value?.model ?? 'none'
  const current = keyOf(value)
  const items: MenuEntry[] = [{ id: 'none', label: t('none') }]
  for (const group of groups(catalog?.groups ?? [])) {
    if (group.models.length === 0) continue
    items.push({ type: 'label', id: `provider:${group.id}`, text: group.name })
    for (const model of group.models) {
      items.push({ id: keyOf({ provider: group.id, model: model.id }), label: `${model.name} · ${group.name}` })
    }
  }
  if (typeof value !== 'string' && !items.some(item => item.id === current)) {
    items.splice(1, 0, { id: current, disabled: true, label: `${t('unavailable')} · ${value.provider}/${value.model}` })
  }
  const selected = items.find(item => item.id === current)
  const disabled = settings.status !== 'ready' || !settings.writable || saving
  const close = useCallback(() => { setOpen(false) }, [])
  const toggle = useCallback(() => { setOpen(shown => !shown) }, [])
  const select = useCallback((key: string): void => {
    setOpen(false)
    if (key === current) return
    const [provider, model] = key === 'none' ? [] : JSON.parse(key) as [string, string]
    setSaving(true)
    setFailed(false)
    void choose(provider === undefined || model === undefined ? 'none' : { provider, model }).then((saved) => { setFailed(!saved) }, () => { setFailed(true) }).finally(() => { setSaving(false) })
  }, [choose, current])
  return <section className={css.card} aria-labelledby={titleId}>
    <div>
      <h3 id={titleId} className={css.title}>{t('title')}</h3>
      <p className={css.hint}>{t('hint')}</p>
    </div>
    <div className={css.row}>
      <span>{t('quickModel')}</span>
      <Menu open={open && !disabled} onClose={close} items={items} selectedId={current}
        portal autoFocus align="end" minWidthFromAnchor onSelect={select}
        anchor={<button type="button" className={css.trigger} disabled={disabled} aria-label={t('quickModel')}
          aria-describedby={valueId} aria-haspopup="menu" aria-expanded={open} onClick={toggle}>
          <span id={valueId}>{selected !== undefined && !('type' in selected) ? selected.label : null}</span>
          <IconChevronDownOutlineRegular />
        </button>} />
    </div>
    {failed ? <p className={css.error} role="alert">{t('failed')}</p> : null}
  </section>
}
