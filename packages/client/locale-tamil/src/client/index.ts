/** Tamil as a selectable interface language, with English for text not yet translated. */
import type { Context as ClientContext } from '@deepseek-ai/cordis'
import type {} from '@deepseek-ai/dsh-client-locale/client'
import { appDictionaries } from './dictionaries/app.ts'
import { settingsDictionaries } from './dictionaries/settings.ts'

/** Client service this module requires. */
export const inject = ['locale']

/**
 * Add Tamil and its text to the language list.
 * @param ctx - client plugin context.
 */
export function apply(ctx: ClientContext): void {
  for (const [namespace, dictionary] of Object.entries({ ...appDictionaries, ...settingsDictionaries })) {
    ctx.effect(() => ctx.locale.register(namespace, 'ta', dictionary), `locale-tamil: ${namespace}`)
  }
  ctx.effect(() => ctx.locale.addLanguage({ id: 'ta', label: 'தமிழ்', fallback: 'en' }), 'locale-tamil: language')
}
