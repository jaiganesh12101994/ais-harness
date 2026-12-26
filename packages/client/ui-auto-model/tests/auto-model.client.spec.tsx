// @vitest-environment jsdom
/** Both controls through the real plugin body: choosing, switching, failures and disposal. */
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import type { ComponentType } from 'react'
import { afterEach, expect, it, onTestFinished, vi } from 'vitest'
import { Context } from '@deepseek-ai/cordis'
import Schema from '@deepseek-ai/schemastery'
import { LocaleRuntime } from '@deepseek-ai/dsh-client-locale/client'
import { createSnapshotStore } from '@deepseek-ai/dsh-client-store'
import { bindSnapshotSelector, TestRemote } from '@deepseek-ai/dsh-client-test-runtime'
import { SlotRegistry } from '@deepseek-ai/dsh-client-ui-renderer/client'
import { apply as settingsApply, inject as settingsInject } from '@deepseek-ai/dsh-client-ui-settings/client'
import { apply, inject } from '../src/client/index.ts'
import { apply as hostApply } from '../src/index.ts'
import { AutoModelSwitch, type AutoModelSwitchInjected, type AutoModelSwitchProps } from '../src/client/AutoModelSwitch.tsx'
import { en } from '../src/client/locales.ts'
import { QuickModelCard, type AutoModelSettings, type QuickModelCardInjected, type QuickModelCardProps } from '../src/client/QuickModelCard.tsx'

globalThis.ResizeObserver ??= class { observe() {} unobserve() {} disconnect() {} } as typeof ResizeObserver
afterEach(cleanup)

const FLASH = { provider: 'p', model: 'flash' }
const t = ((key: keyof typeof en) => en[key]) as QuickModelCardProps['t']
const schema = JSON.parse(JSON.stringify(Schema.object({ enabled: Schema.boolean(), model: Schema.any() }).toJSON())) as object

async function mount(value: AutoModelSettings, served = true) {
  const ctx = new Context()
  onTestFinished(() => ctx.fiber.dispose())
  await ctx.plugin(SlotRegistry).await()
  ctx.provide('locale', new LocaleRuntime(ctx))
  ctx.provide('modelDirectories', {
    catalogState: createSnapshotStore({
      status: 'ready', error: null,
      value: { groups: [
        { id: 'p', name: 'Provider', models: [{ id: 'flash', name: 'Flash' }] },
        { id: 'e', name: 'Empty', models: [] },
      ] },
    }),
    pickerGroups: (groups: unknown) => groups,
  } as never)
  new TestRemote(ctx, {
    settings: { describe: async () => ({ ok: true, value: { writable: true, hasDocument: true, namespaces: served
      ? [{ ns: 'auto-model', schema, value, applies: 'live', secrets: [], revision: 1 }]
      : [] } }) },
  } as never)
  await ctx.plugin({ inject: [...settingsInject], apply: settingsApply }).await()
  const slots = ctx.get('slots') as SlotRegistry
  slots.register({ name: 'root', children: {
    'settings.models.footer': { kind: 'list', scope: 'root' }, 'conversation.input.model.options': { kind: 'list', scope: 'root' },
  } } as never, () => null)
  const fiber = ctx.plugin({ inject, apply })
  await fiber.await()
  await ctx.configForms.describe().ensure()
  const form = ctx.configForms.get<AutoModelSettings>('auto-model')
  const entries = (name: string) => slots.entries(name as never)
  const reportFailure = vi.fn()
  return {
    fiber, form, entries, reportFailure,
    showCard() {
      const face: QuickModelCardInjected = entries('settings.models.footer')[0]!.inject!() as never
      const Card = QuickModelCard as ComponentType<Partial<QuickModelCardProps>>
      render(<Card {...face} t={t}
        useSettings={bindSnapshotSelector(face.hooks.settings)} useCatalog={bindSnapshotSelector(face.hooks.catalog)} />)
    },
    showSwitch() {
      const face: AutoModelSwitchInjected = entries('conversation.input.model.options')[0]!.inject!() as never
      const Row = AutoModelSwitch as ComponentType<Partial<AutoModelSwitchProps>>
      render(<Row {...face} t={t} locked={false} reportFailure={reportFailure} useSettings={bindSnapshotSelector(face.hooks.settings)} />)
    },
  }
}

const trigger = () => screen.getByRole<HTMLButtonElement>('button', { name: 'Quick model' })

it('appears only while the Host serves the settings and leaves with the plugin', async () => {
  expect(hostApply).not.toThrow()
  expect((await mount({ enabled: true, model: 'none' }, false)).entries('settings.models.footer')).toHaveLength(0)
  const { fiber, entries } = await mount({ enabled: true, model: 'none' })
  expect(entries('settings.models.footer')).toHaveLength(1)
  expect(entries('conversation.input.model.options')).toHaveLength(1)
  await fiber.dispose()
  expect(entries('settings.models.footer')).toHaveLength(0)
  expect(entries('conversation.input.model.options')).toHaveLength(0)
})

it('chooses a quick model, turns the feature on with it, and reports a failed save', async () => {
  const { form, showCard } = await mount({ enabled: false, model: 'none' })
  const mutate = vi.spyOn(form, 'mutate').mockResolvedValue(false)
  showCard()
  expect(trigger().textContent).toBe(en.none)
  fireEvent.click(trigger())
  fireEvent.click(await screen.findByText('Flash · Provider'))
  expect(mutate).toHaveBeenCalledWith([{ op: 'set', path: ['model'], value: FLASH }, { op: 'set', path: ['enabled'], value: true }])
  expect((await screen.findByRole('alert')).textContent).toBe(en.failed)
  mutate.mockRejectedValueOnce(new Error('offline'))
  await waitFor(() => { expect(trigger().disabled).toBe(false) })
  fireEvent.click(trigger())
  fireEvent.click(await screen.findByText('Flash · Provider'))
  await screen.findByRole('alert')
})

it('shows a quick model that is no longer listed and can clear it', async () => {
  const { form, showCard } = await mount({ enabled: true, model: { provider: 'gone', model: 'old' } })
  const mutate = vi.spyOn(form, 'mutate').mockResolvedValue(true)
  showCard()
  expect(trigger().textContent).toBe('Unavailable · gone/old')
  fireEvent.click(trigger())
  fireEvent.click(await screen.findByText(en.none))
  expect(mutate).toHaveBeenCalledWith([{ op: 'set', path: ['model'], value: 'none' }])
})

it('offers the menu switch once a quick model is chosen', async () => {
  const without = await mount({ enabled: true, model: 'none' })
  without.showSwitch()
  expect(screen.queryByRole('switch')).toBeNull()
  cleanup()
  const { form, reportFailure, showSwitch } = await mount({ enabled: true, model: FLASH })
  const set = vi.spyOn(form, 'set').mockRejectedValueOnce(new Error('offline')).mockResolvedValue(true)
  showSwitch()
  const control = screen.getByRole<HTMLButtonElement>('switch', { name: en.title })
  expect(control.getAttribute('aria-checked')).toBe('true')
  fireEvent.click(control)
  expect(set).toHaveBeenCalledWith('enabled', false)
  await waitFor(() => { expect(reportFailure).toHaveBeenCalledWith(en.failed) })
  await waitFor(() => { expect(control.disabled).toBe(false) })
  fireEvent.click(control)
  await waitFor(() => { expect(set).toHaveBeenCalledTimes(2) })
  expect(reportFailure).toHaveBeenCalledTimes(1)
})
