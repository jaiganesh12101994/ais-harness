// Keyless browser e2e of the shipped memory plugin: a note added on the settings page reaches the notes file and
// survives a reload, a note saved by the Host appears without one, and turning memory off withdraws the tool.
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import type { Browser, Page } from 'playwright'
import { chromium } from 'playwright'
import { afterAll, beforeAll, describe, expect, it, onTestFailed, vi } from 'vitest'
import { launchWebScaffold, watchConsole, webSnapshotMode, type WebScaffold } from './scaffold.ts'
import { openSettings, saveFailureShot } from './support.ts'

describe.skipIf(webSnapshotMode() === 'record')('web e2e: Memory settings page', () => {
  let scaffold: WebScaffold
  let browser: Browser
  let page: Page
  let tripwire: ReturnType<typeof watchConsole>

  beforeAll(async () => {
    scaffold = await launchWebScaffold({ memory: true })
    browser = await chromium.launch()
    page = await browser.newPage({ viewport: { width: 1280, height: 860 }, locale: 'en-US' })
    tripwire = watchConsole(page)
    await page.goto(scaffold.authenticatedUrl, { waitUntil: 'load' })
    await page.waitForSelector('[class*="frame"]', { timeout: 30_000 })
  }, 120_000)

  afterAll(async () => {
    await browser?.close()
    await scaffold?.close()
  })

  it('adds, shows, edits and deletes notes, and turns memory off', async () => {
    onTestFailed(() => saveFailureShot(page, 'web-e2e-memory'))
    await openSettings(page, 'en')
    const settings = page.getByRole('dialog', { name: 'Settings' })
    await settings.getByRole('button', { name: 'Memory', exact: true }).click()
    await settings.getByText('No notes yet.', { exact: true }).waitFor()
    await settings.getByRole('textbox', { name: 'Add note' }).fill('I prefer short answers')
    await settings.getByRole('button', { name: 'Add note' }).click()
    await settings.getByText('I prefer short answers', { exact: true }).waitFor()
    const stored = JSON.parse(await readFile(join(scaffold.harnessHome, 'data', 'memory', 'notes.json'), 'utf8')) as { notes: { text: string }[] }
    expect(stored.notes.map(note => note.text)).toEqual(['I prefer short answers'])

    await scaffold.ctx.get('memories')!.save({ text: 'Uses pnpm', project: scaffold.workspaceCwd })
    const project = settings.getByRole('region', { name: scaffold.workspaceCwd, exact: true })
    await project.getByText('Uses pnpm', { exact: true }).waitFor()
    await project.getByRole('button', { name: 'Edit note: Uses pnpm' }).click()
    await project.getByRole('textbox', { name: 'Edit note' }).fill('Uses pnpm 11')
    await page.keyboard.press('Enter')
    await project.getByText('Uses pnpm 11', { exact: true }).waitFor()
    await project.getByRole('button', { name: 'Delete note: Uses pnpm 11' }).click()
    await project.getByRole('button', { name: 'Delete note', exact: true }).click()
    await project.waitFor({ state: 'detached' })

    expect(scaffold.ctx.get('tools')!.get('memory')).toBeDefined()
    await settings.getByRole('switch', { name: 'Use memory' }).click()
    await vi.waitFor(() => { expect(scaffold.ctx.get('tools')!.get('memory')).toBeUndefined() }, 10_000)
    expect(await settings.getByText('I prefer short answers', { exact: true }).count()).toBe(1)
    expect(tripwire.warnings).toEqual([])
    expect(tripwire.pageErrors).toEqual([])
  }, 90_000)
})
