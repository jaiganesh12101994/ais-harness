import { describe, expect, it } from 'vitest'
import { en as chat } from '../../ui-chat/src/client/locale.ts'
import { en as conversation } from '../../ui-conversation/src/client/locales.ts'
import { en as models } from '../../ui-settings-models/src/client/locales.ts'
import { en as workspace } from '../../ui-workspace/src/client/locales.ts'
import { appDictionaries } from '../src/client/dictionaries/app.ts'
import { settingsDictionaries } from '../src/client/dictionaries/settings.ts'
import { apply } from '../src/client/index.ts'

const placeholders = (text: string): string[] => [...new Set(text.match(/\{\w+\}/g) ?? [])].sort()

describe('Tamil language pack', () => {
  it.each([
    ['chat', chat, appDictionaries],
    ['conversation', conversation, appDictionaries],
    ['workspace', workspace, appDictionaries],
    ['settings.models', models, settingsDictionaries],
  ] as const)('keeps every %s key and placeholder in step with English', (namespace, english, dictionaries) => {
    const source: Readonly<Record<string, string>> = english
    for (const [key, text] of Object.entries(dictionaries[namespace] ?? {})) {
      expect(source, key).toHaveProperty([key])
      expect(placeholders(text), key).toEqual(placeholders(source[key] ?? ''))
    }
  })

  it('registers every dictionary under ta and falls back to English', () => {
    const registered: string[] = []
    const languages: unknown[] = []
    apply({
      effect: (run: () => unknown) => run(),
      locale: {
        register: (namespace: string, locale: string) => { registered.push(`${locale}:${namespace}`); return () => {} },
        addLanguage: (language: unknown) => { languages.push(language); return () => {} },
      },
    } as never)
    expect(registered).toContain('ta:chat')
    expect(registered).toContain('ta:settings.models')
    expect(new Set(registered).size).toBe(registered.length)
    expect(languages).toEqual([{ id: 'ta', label: 'தமிழ்', fallback: 'en' }])
  })
})
