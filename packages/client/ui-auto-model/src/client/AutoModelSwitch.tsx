/** Model menu switch for automatic model choice, shown once a quick model is chosen. */
import { useCallback, useState } from 'react'
import type { ObservableSnapshot } from '@deepseek-ai/dsh-client-store'
import { Switch } from '@deepseek-ai/dsh-client-ui-primitives/client'
import type {} from '@deepseek-ai/dsh-client-ui-model-selection/client'
import type { ConfigFormSnapshot } from '@deepseek-ai/dsh-client-ui-settings/client'
import type { InjectFace, PropsLocale, PropsRuntime } from '@deepseek-ai/dsh-client-ui-slots/client'
import type { AutoModelSettings } from './QuickModelCard.tsx'
import css from './AutoModel.module.css'

/** State and action supplied by the plugin. */
export interface AutoModelSwitchInjected {
  hooks: { settings: ObservableSnapshot<ConfigFormSnapshot<AutoModelSettings>> }
  setEnabled(enabled: boolean): Promise<boolean>
}

/** Props of {@link AutoModelSwitch}. */
export type AutoModelSwitchProps =
  PropsRuntime<'conversation.input.model.options'> & PropsLocale<'autoModel'> & InjectFace<AutoModelSwitchInjected>

/**
 * Render the switch.
 * @param props - settings, action, menu state and copy.
 * @returns the menu row, or nothing without a quick model.
 */
export function AutoModelSwitch({ useSettings, setEnabled, locked, reportFailure, t }: AutoModelSwitchProps) {
  const settings = useSettings(state => state)
  const [saving, setSaving] = useState(false)
  const change = useCallback((enabled: boolean) => {
    setSaving(true)
    void setEnabled(enabled).catch(() => false).then((saved) => {
      setSaving(false)
      if (!saved) reportFailure(t('failed'))
    })
  }, [reportFailure, setEnabled, t])
  if (settings.value === undefined || settings.value.model === 'none') return null
  return <div className={css.option}>
    <span className={css.optionLabel}>{t('title')}</span>
    <Switch checked={settings.value.enabled} label={t('title')} disabled={locked || saving || !settings.writable} onChange={change} />
  </div>
}
