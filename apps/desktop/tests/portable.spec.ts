import { execFile } from 'node:child_process'
import { mkdir, mkdtemp, readdir, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { promisify } from 'node:util'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'

vi.mock('electron', () => ({ app: { isPackaged: false, setPath: vi.fn() } }))

import { configurePortableData } from '../src/portable.ts'
import { packagePortable } from '../scripts/package-portable.ts'
import { parseDesktopPackageInvocation } from '../scripts/package-target.ts'
import { localUnsignedPackageEnvironment, validateDesktopPackageEnvironment } from '../scripts/desktop-package-environment.mjs'

let root: string
beforeEach(async () => { root = await mkdtemp(join(tmpdir(), 'ais-portable-')) })
afterEach(async () => { await rm(root, { recursive: true, force: true }) })

function launch(platform: NodeJS.Platform = 'win32', isPackaged = true) {
  const application = { isPackaged, setPath: vi.fn() }
  const environment: NodeJS.ProcessEnv = { DSH_HOME: 'inherited' }
  return { application, environment, result: () => configurePortableData({
    application, platform, executable: join(root, 'AIS Harness.exe'), environment }) }
}

it('keeps application data beside a portable executable', async () => {
  await mkdir(join(root, 'data'))
  const portable = launch()
  expect(portable.result()).toBe(true)
  expect(portable.application.setPath).toHaveBeenCalledWith('userData', join(root, 'data', 'app'))
  expect(portable.environment.DSH_HOME).toBe(join(root, 'data', 'home'))
})

it('leaves installed, development and other-platform launches unchanged', async () => {
  const installed = launch()
  expect(installed.result()).toBe(false)
  await mkdir(join(root, 'data'))
  for (const other of [launch('win32', false), launch('linux')]) {
    expect(other.result()).toBe(false)
    expect(other.application.setPath).not.toHaveBeenCalled()
    expect(other.environment.DSH_HOME).toBe('inherited')
  }
  expect(installed.application.setPath).not.toHaveBeenCalled()
})

it('accepts a local Windows build without an update service', () => {
  const invocation = parseDesktopPackageInvocation(['win-x64', '--local'], 'win32', 'x64')
  expect(invocation).toMatchObject({ unsigned: true, local: true, directory: false })
  const environment = localUnsignedPackageEnvironment({})
  expect(() => { validateDesktopPackageEnvironment(environment, invocation.target, invocation) }).toThrow()
  expect(() => { validateDesktopPackageEnvironment({ ...environment, DSH_DESKTOP_LOCAL_BUILD: '1' }, invocation.target, invocation) }).not.toThrow()
  expect(() => parseDesktopPackageInvocation(['mac-arm64', '--local'], 'darwin', 'arm64')).toThrow('--local requires a Windows target')
})

it.runIf(process.platform === 'win32')('archives the application with a data directory and removes its staging files', async () => {
  const application = join(root, 'application')
  const output = join(root, 'output')
  await mkdir(join(application, 'resources'), { recursive: true })
  await mkdir(output)
  await writeFile(join(application, 'AIS Harness.exe'), 'executable')
  await writeFile(join(application, 'resources', 'app.asar'), 'archive')
  const archive = await packagePortable({ application, output, filename: 'portable.zip' })
  expect(await readdir(output)).toEqual(['portable.zip'])
  const extracted = join(root, 'extracted')
  await mkdir(extracted)
  await promisify(execFile)(join(process.env.SystemRoot!, 'System32', 'tar.exe'), ['-xf', archive, '-C', extracted])
  expect((await readdir(extracted, { recursive: true })).sort()).toEqual(
    ['AIS Harness.exe', 'data', join('data', 'README.txt'), 'resources', join('resources', 'app.asar')])
})
