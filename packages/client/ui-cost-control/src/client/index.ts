/** Cost of the open chat and the spending card, shown while the Host runs cost control. */
import type { Context } from '@deepseek-ai/cordis'
import type {} from '@deepseek-ai/dsh-api-remotes/client'
import type {} from '@deepseek-ai/dsh-client-locale/client'
import type {} from '@deepseek-ai/dsh-client-ui-conversation/client'
import type {} from '@deepseek-ai/dsh-client-ui-renderer/client'
import type {} from '@deepseek-ai/dsh-client-ui-settings/client'
import type {} from '@deepseek-ai/dsh-client-ui-settings-models/client'
import { CostPill } from './CostPill.tsx'
import { de, en, es, fr, ja, pt, ru, zh } from './locales.ts'
import { SpendingCard, type SpendingCardInjected, type SpendingSettings } from './SpendingCard.tsx'
import { SpendingController } from './spending-controller.ts'

declare module '@deepseek-ai/dsh-client-ui-slots/client' {
  interface LocaleNamespaceMap {
    /** Cost control copy. */
    costControl: keyof typeof en
  }
}

/** Services used by the browser companion. */
export const inject = ['slots', 'locale', 'remote', 'remote:spending', 'configForms']

/**
 * Register the chat cost and the Models page card while the Host serves the settings.
 * @param ctx - browser plugin context.
 */
export function apply(ctx: Context): void {
  const locale = 'costControl'
  ctx.effect(() => ctx.locale.register(locale, { en, zh, ja, es, fr, de, ru, pt }), 'ui-cost-control: dictionaries')
  const controller = new SpendingController(ctx)
  const settings = ctx.configForms.get<SpendingSettings>('cost-control')
  ctx.effect(() => {
    const disposers = [
      ctx.remote.$on('spending/changed', () => { controller.refresh() }),
      ctx.on('connection/reset', () => { controller.refresh() }),
    ]
    return () => { for (const dispose of disposers) dispose() }
  }, 'ui-cost-control: cost changes')
  const card = (): SpendingCardInjected => ({
    hooks: { settings, spending: controller.state },
    load: () => controller.load(),
    setLimit: (limit, usd) => settings.set(limit, usd),
  })
  ctx.effect(() => ctx.configForms.whileServed(['cost-control'], () => {
    const disposers = [
      ctx.slots.inject('settings.models.footer', () => ctx.slots.register({
        name: 'settings.models.footer', id: 'cost-control', order: 20, locale, inject: card,
      }, SpendingCard)),
      ctx.slots.inject('conversation.composer.dock', () => ctx.slots.register({
        name: 'conversation.composer.dock', id: 'cost', order: 2, locale,
      }, CostPill)),
    ]
    return () => { for (const dispose of disposers) void dispose() }
  }), 'ui-cost-control: controls')
}
