/** The Compare page and its sidebar entry. */
import type { Context } from '@deepseek-ai/cordis'
import type {} from '@deepseek-ai/dsh-api-remotes/client'
import type {} from '@deepseek-ai/dsh-client-locale/client'
import type { MainPanelId } from '@deepseek-ai/dsh-client-ui-layout/client'
import type {} from '@deepseek-ai/dsh-client-ui-model-selection/client'
import type {} from '@deepseek-ai/dsh-client-ui-renderer/client'
import type {} from '@deepseek-ai/dsh-client-ui-sidebar/client'
import type {} from '@deepseek-ai/dsh-client-ui-workspace/client'
import { ComparisonController } from './comparison-controller.ts'
import { ComparisonIcon } from './ComparisonIcon.tsx'
import { ComparisonPage, type ComparisonPageInjected } from './ComparisonPage.tsx'
import { de, en, es, fr, ja, pt, ru, zh } from './locales.ts'

declare module '@deepseek-ai/dsh-client-ui-slots/client' {
  interface LocaleNamespaceMap {
    /** Model comparison copy. */
    modelComparison: keyof typeof en
  }
}

const PANEL_ID = 'model-comparison' as MainPanelId

/** Services used by the browser companion. */
export const inject = ['slots', 'locale', 'remote', 'remote:modelComparison', 'modelDirectories', 'uiWorkspace']

/**
 * Register the page and its sidebar entry.
 * @param ctx - browser plugin context.
 */
export function apply(ctx: Context): void {
  const locale = 'modelComparison'
  ctx.effect(() => ctx.locale.register(locale, { en, zh, ja, es, fr, de, ru, pt }), 'ui-model-comparison: dictionaries')
  const controller = new ComparisonController(ctx)
  ctx.effect(() => () => { controller.stop() }, 'ui-model-comparison: open answers')
  const page = (): ComparisonPageInjected => ({
    hooks: { comparison: controller.state, catalog: ctx.modelDirectories.catalogState },
    groups: groups => ctx.modelDirectories.pickerGroups(groups),
    setQuestion: (question) => { controller.setQuestion(question) },
    toggle: (model) => { controller.toggle(model) },
    ask: () => { controller.ask() },
    stop: () => { controller.stop() },
    startChat: ({ provider, model }, question) => {
      ctx.uiWorkspace.startSession(undefined, {
        prompt: question,
        whenDraftExists: 'append',
        prepare: (sessionId) => { void ctx.modelDirectories.directoryFor(sessionId).select({ provider, model }) },
      })
    },
  })
  ctx.slots.inject('main', () => ctx.slots.register({ name: 'main', key: PANEL_ID, locale, inject: page }, ComparisonPage))
  ctx.slots.inject('sidebar.panellist', () => ctx.slots.register({
    name: 'sidebar.panellist', id: PANEL_ID, order: 15, locale, label: () => ctx.locale.bind(locale)('nav'),
  }, ComparisonIcon))
}
