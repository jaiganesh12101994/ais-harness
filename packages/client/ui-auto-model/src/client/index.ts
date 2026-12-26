/** Automatic model choice controls, shown while the Host runs its plugin. */
import type { Context } from '@deepseek-ai/cordis'
import type {} from '@deepseek-ai/dsh-client-locale/client'
import type {} from '@deepseek-ai/dsh-client-ui-model-selection/client'
import type {} from '@deepseek-ai/dsh-client-ui-renderer/client'
import type {} from '@deepseek-ai/dsh-client-ui-settings/client'
import type {} from '@deepseek-ai/dsh-client-ui-settings-models/client'
import { AutoModelSwitch, type AutoModelSwitchInjected } from './AutoModelSwitch.tsx'
import { de, en, es, fr, ja, pt, ru, zh } from './locales.ts'
import { QuickModelCard, type AutoModelSettings, type QuickModelCardInjected } from './QuickModelCard.tsx'

declare module '@deepseek-ai/dsh-client-ui-slots/client' {
  interface LocaleNamespaceMap {
    /** Automatic model choice copy. */
    autoModel: keyof typeof en
  }
}

/** Services used by the browser companion. */
export const inject = ['slots', 'locale', 'configForms', 'modelDirectories']

/**
 * Register the Models page card and the model menu switch while the Host serves the settings.
 * @param ctx - browser plugin context.
 */
export function apply(ctx: Context): void {
  const locale = 'autoModel'
  ctx.effect(() => ctx.locale.register(locale, { en, zh, ja, es, fr, de, ru, pt }), 'ui-auto-model: dictionaries')
  const settings = ctx.configForms.get<AutoModelSettings>('auto-model')
  const card = (): QuickModelCardInjected => ({
    hooks: { settings, catalog: ctx.modelDirectories.catalogState },
    groups: groups => ctx.modelDirectories.pickerGroups(groups),
    choose: model => settings.mutate([
      { op: 'set', path: ['model'], value: typeof model === 'string' ? model : { ...model } },
      ...model === 'none' ? [] : [{ op: 'set' as const, path: ['enabled'], value: true }],
    ]),
  })
  const option = (): AutoModelSwitchInjected => ({
    hooks: { settings }, setEnabled: enabled => settings.set('enabled', enabled),
  })
  ctx.effect(() => ctx.configForms.whileServed(['auto-model'], () => {
    const disposers = [
      ctx.slots.inject('settings.models.footer', () => ctx.slots.register({
        name: 'settings.models.footer', id: 'auto-model', order: 10, locale, inject: card,
      }, QuickModelCard)),
      ctx.slots.inject('conversation.input.model.options', () => ctx.slots.register({
        name: 'conversation.input.model.options', id: 'auto-model', order: -10, locale, inject: option,
      }, AutoModelSwitch)),
    ]
    return () => { for (const dispose of disposers) void dispose() }
  }), 'ui-auto-model: controls')
}
