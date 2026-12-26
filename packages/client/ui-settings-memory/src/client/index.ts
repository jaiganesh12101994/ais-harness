/** The Memory settings page, shown while the Host runs the memory plugin. */
import type { Context } from '@deepseek-ai/cordis'
import type {} from '@deepseek-ai/dsh-api-remotes/client'
import type {} from '@deepseek-ai/dsh-client-locale/client'
import type {} from '@deepseek-ai/dsh-client-ui-renderer/client'
import type {} from '@deepseek-ai/dsh-client-ui-settings/client'
import type {} from '@deepseek-ai/dsh-client-ui-settings-general/client'
import { MemoryController } from './memory-controller.ts'
import { MemorySection, type MemorySectionInjected, type MemorySettings } from './MemorySection.tsx'
import { de, en, es, fr, ja, pt, ru, zh } from './locales.ts'

declare module '@deepseek-ai/dsh-client-ui-slots/client' {
  interface LocaleNamespaceMap {
    /** Memory settings page copy. */
    'settings.memory': keyof typeof en
  }
}

/** Services used by the browser companion. */
export const inject = ['slots', 'locale', 'remote', 'remote:memories', 'configForms']

/**
 * Register the page while the Host serves the memory settings.
 * @param ctx - browser plugin context.
 */
export function apply(ctx: Context): void {
  const locale = 'settings.memory'
  ctx.effect(() => ctx.locale.register(locale, { en, zh, ja, es, fr, de, ru, pt }), 'ui-settings-memory: dictionaries')
  const controller = new MemoryController(ctx)
  const settings = ctx.configForms.get<MemorySettings>('memory')
  ctx.effect(() => {
    const disposers = [
      ctx.remote.$on('memory/changed', () => { controller.refresh() }),
      ctx.on('connection/reset', () => { controller.refresh() }),
    ]
    return () => { for (const dispose of disposers) dispose() }
  }, 'ui-settings-memory: note changes')
  const face = (): MemorySectionInjected => ({
    hooks: { memory: controller.state, settings },
    load: () => controller.load(),
    save: (text, id) => controller.save(text, id),
    remove: id => controller.remove(id),
    setEnabled: enabled => settings.set('enabled', enabled),
  })
  ctx.effect(() => ctx.configForms.whileServed(['memory'], () => ctx.slots.inject('settings.section', () => ctx.slots.register({
    name: 'settings.section', id: 'memory', order: 15, label: () => ctx.locale.bind(locale)('nav'), locale, inject: face,
  }, MemorySection))), 'ui-settings-memory: page')
}
