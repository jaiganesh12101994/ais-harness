/** Keyless browser e2e of the shipped automatic model choice controls: pick a quick model, then switch the feature from the model menu. */
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright'
import { expect, it, onTestFailed, onTestFinished } from 'vitest'
import { launchWebScaffold, watchConsole, webSnapshotMode } from './scaffold.ts'
import { connectFreshWorkspace, openSettings, saveFailureShot } from './support.ts'

it.skipIf(webSnapshotMode() === 'record')('chooses a quick model and switches automatic model choice', async () => {
  const scaffold = await launchWebScaffold({
    replayFixture: fileURLToPath(new URL('./fixtures/model-badge/session.v4.jsonl', import.meta.url)),
    replayProvidersOnly: true,
  })
  onTestFinished(() => scaffold.close())
  const browser = await chromium.launch()
  onTestFinished(() => browser.close())
  const page = await browser.newPage({ locale: 'en-US', viewport: { width: 1280, height: 860 } })
  onTestFailed(() => saveFailureShot(page, 'web-e2e-auto-model'))
  const errors = watchConsole(page)
  const saved = () => scaffold.ctx.settings.describe().find(entry => entry.ns === 'auto-model')?.value
  await page.goto(scaffold.authenticatedUrl)

  await openSettings(page, 'en')
  const settings = page.getByRole('dialog', { name: 'Settings' })
  await settings.getByRole('button', { name: 'Models', exact: true }).click()
  const quick = settings.getByRole('region', { name: 'Automatic model choice' }).getByRole('button', { name: 'Quick model' })
  expect(await quick.textContent()).toBe('None (always use my model)')
  await quick.click()
  await page.getByRole('menuitem', { name: 'DeepSeek-V4-Flash-Vision-Exp · DeepSeek', exact: true }).click()
  const model = { provider: 'deepseek-official', model: 'deepseek-v4-flash-vision-exp' }
  await expect.poll(saved).toMatchObject({ enabled: true, model })
  await page.keyboard.press('Escape')
  await settings.waitFor({ state: 'detached' })

  await connectFreshWorkspace(page, scaffold.workspaceCwd)
  await page.getByRole('button', { name: /Select model/ }).click()
  const control = page.getByRole('switch', { name: 'Automatic model choice' })
  expect(await control.getAttribute('aria-checked')).toBe('true')
  await control.click()
  await expect.poll(saved).toMatchObject({ enabled: false, model })
  expect(errors.pageErrors).toEqual([])
}, 90_000)
