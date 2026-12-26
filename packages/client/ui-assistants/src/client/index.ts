/** The Assistants page and its sidebar entry. */
import type { Context } from '@deepseek-ai/cordis'
import type {} from '@deepseek-ai/dsh-api-remotes/client'
import type {} from '@deepseek-ai/dsh-client-locale/client'
import type { MainPanelId } from '@deepseek-ai/dsh-client-ui-layout/client'
import type {} from '@deepseek-ai/dsh-client-ui-model-selection/client'
import type {} from '@deepseek-ai/dsh-client-ui-renderer/client'
import type {} from '@deepseek-ai/dsh-client-ui-sidebar/client'
import type {} from '@deepseek-ai/dsh-client-ui-workspace/client'
import { AssistantsController } from './assistants-controller.ts'
import { AssistantsIcon } from './AssistantsIcon.tsx'
import { AssistantsPage, type AssistantsPageInjected } from './AssistantsPage.tsx'
import { de, en, es, fr, ja, pt, ru, zh } from './locales.ts'

declare module '@deepseek-ai/dsh-client-ui-slots/client' {
  interface LocaleNamespaceMap {
    /** Assistants page copy. */
    assistants: keyof typeof en
  }
}

const PANEL_ID = 'assistants' as MainPanelId

/** Services used by the browser companion. */
export const inject = ['slots', 'locale', 'remote', 'remote:assistants', 'modelDirectories', 'uiWorkspace']

/**
 * Register the page and its sidebar entry.
 * @param ctx - browser plugin context.
 */
export function apply(ctx: Context): void {
  const locale = 'assistants'
  ctx.effect(() => ctx.locale.register(locale, { en, zh, ja, es, fr, de, ru, pt }), 'ui-assistants: dictionaries')
  const controller = new AssistantsController(ctx)
  ctx.effect(() => {
    const disposers = [
      ctx.remote.$on('assistants/changed', () => { controller.refresh() }),
      ctx.on('connection/reset', () => { controller.refresh() }),
    ]
    return () => { for (const dispose of disposers) dispose() }
  }, 'ui-assistants: changes')
  const page = (): AssistantsPageInjected => ({
    hooks: { assistants: controller.state, catalog: ctx.modelDirectories.catalogState },
    groups: groups => ctx.modelDirectories.pickerGroups(groups),
    load: () => controller.load(),
    save: request => controller.save(request),
    remove: id => controller.remove(id),
    startChat: (id) => { ctx.uiWorkspace.startSession(undefined, { clearPreviousDraft: false, agentPreset: id }) },
  })
  ctx.slots.inject('main', () => ctx.slots.register({ name: 'main', key: PANEL_ID, locale, inject: page }, AssistantsPage))
  ctx.slots.inject('sidebar.panellist', () => ctx.slots.register({
    name: 'sidebar.panellist', id: PANEL_ID, order: 12, locale, label: () => ctx.locale.bind(locale)('nav'),
  }, AssistantsIcon))
}
