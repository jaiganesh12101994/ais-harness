/** Plugin ZIPs: which archives are packed for pnpm, what the tarball holds, and which are refused. */
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, utimesSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { basename, join } from 'node:path'
import { strToU8, zipSync } from 'fflate'
import { extract, list } from 'tar'
import { describe, expect, it, onTestFinished } from 'vitest'
import { packPluginZip, PLUGIN_ARCHIVES_DIR, type PluginZipOptions } from '../src/plugin-zip.ts'

const PATCH = '[]\n'

function manifest(fields: object = {}): string {
  return JSON.stringify({ name: 'dsh-hello', version: '1.0.0', main: './index.js', dsh: { bundle: { patch: './cordis.patch.yml' } }, ...fields })
}

/** A runnable plugin's files below one archive directory. */
function plugin(dir = '', fields: object = {}): Record<string, string> {
  return { [`${dir}package.json`]: manifest(fields), [`${dir}index.js`]: 'export {}\n', [`${dir}cordis.patch.yml`]: PATCH }
}

function zip(files: Record<string, string>): Uint8Array {
  return zipSync(Object.fromEntries(Object.entries(files).map(([name, text]) => [name, strToU8(text)])))
}

function bench(options: Partial<PluginZipOptions> = {}) {
  const profileDir = mkdtempSync(join(tmpdir(), 'plugin-zip-'))
  onTestFinished(() => { rmSync(profileDir, { recursive: true, force: true }) })
  const pack = (data: Uint8Array, more: Partial<PluginZipOptions> = {}) => packPluginZip(data, {
    profileDir, installed: new Set(), savedSpecs: [], maxUnpackedBytes: 1024 * 1024, ...options, ...more,
  })
  return { profileDir, pack, archives: join(profileDir, PLUGIN_ARCHIVES_DIR) }
}

/** The files a tarball lists, sorted. */
async function listed(file: string): Promise<string[]> {
  const paths: string[] = []
  await list({ file, onReadEntry: (entry) => { if (entry.type === 'File') paths.push(entry.path) } })
  return paths.sort()
}

describe('packPluginZip', () => {
  it('packs the plugin of a GitHub download in the layout pnpm installs', async () => {
    const { pack, profileDir } = bench()
    const answer = await pack(zip({ ...plugin('hello-main/'), 'hello-main/node_modules/x/index.js': '', 'hello-main/.git/config': '' }))
    expect(answer).toMatchObject({ status: 'accepted', name: 'dsh-hello', version: '1.0.0' })
    if (answer.status !== 'accepted') return
    expect(answer.spec).toMatch(/\.tgz$/)
    expect(await listed(answer.spec)).toEqual(['package/cordis.patch.yml', 'package/index.js', 'package/package.json'])
    await extract({ file: answer.spec, cwd: profileDir })
    expect(readFileSync(join(profileDir, 'package', 'index.js'), 'utf8')).toBe('export {}\n')
  })

  it('finds the only bundle of a repository with several packages and names a scoped one safely', async () => {
    const { pack } = bench()
    const answer = await pack(zip({
      'repo/package.json': '{"name":"root","private":true}', 'repo/broken/package.json': '{', ...plugin('repo/packages/hello/', { name: '@me/hello' }),
    }))
    expect(answer).toMatchObject({ status: 'accepted', name: '@me/hello' })
    if (answer.status === 'accepted') expect(basename(answer.spec)).toMatch(/^me-hello-1\.0\.0-[0-9a-f]{12}\.tgz$/)
  })

  it('takes the outermost bundle over the example bundles below it', async () => {
    const { pack } = bench()
    expect(await pack(zip({ ...plugin('repo/'), ...plugin('repo/examples/other/', { name: 'other' }) }))).toMatchObject({ name: 'dsh-hello' })
  })

  it.each([
    ['not-a-zip', strToU8('not a zip')],
    ['no-plugin', zip({ 'readme.md': '' })],
    ['no-plugin', zip({ 'package.json': '{"name":"plain","version":"1.0.0"}' })],
    ['no-plugin', zip(plugin('', { name: 'Not A Name' }))],
    ['no-plugin', zip(plugin('', { version: 'latest' }))],
    ['several-plugins', zip({ ...plugin('a/', { name: 'a' }), ...plugin('b/', { name: 'b' }) })],
    ['unsafe', zip({ ...plugin(), '../outside.js': '' })],
    ['unsafe', zip({ ...plugin(), '/absolute.js': '' })],
    ['unsafe', zip({ ...plugin(), 'C:/drive.js': '' })],
    ['unsafe', zip({ ...plugin(), '..\\outside.js': '' })],
    ['too-large', zip({ ...plugin(), 'big.bin': 'x'.repeat(2 * 1024 * 1024) })],
    ['not-built', zip(plugin('', { main: './lib/index.js' }))],
    ['not-built', zip(plugin('', { exports: { '.': { types: './index.js', default: './lib/index.js' } } }))],
    ['not-built', zip(plugin('', { exports: { '.': './index.js', './client': './lib/client.js' } }))],
    ['not-built', zip(plugin('', { dependencies: { helper: 'workspace:*' } }))],
    ['not-built', zip(plugin('', { dsh: { bundle: { patch: './missing.yml' } } }))],
  ])('refuses an archive as %s and keeps nothing', async (problem, data) => {
    const { pack, archives } = bench()
    expect(await pack(data)).toMatchObject({ status: 'refused', problem })
    expect(existsSync(archives)).toBe(false)
  })

  it('refuses a plugin that is already installed', async () => {
    const { pack } = bench({ installed: new Set(['dsh-hello']) })
    expect(await pack(zip(plugin()))).toEqual({ status: 'refused', problem: 'already-installed', reason: 'dsh-hello' })
  })

  it('deletes day-old tarballs no dependency names, and keeps saved and recent ones', async () => {
    const { pack, archives } = bench()
    await pack(zip(plugin()))
    for (const name of ['old.tgz', 'saved.tgz', 'recent.tgz']) writeFileSync(join(archives, name), '')
    const past = new Date(Date.now() - 48 * 60 * 60 * 1000)
    for (const name of ['old.tgz', 'saved.tgz']) utimesSync(join(archives, name), past, past)
    await pack(zip(plugin('', { version: '2.0.0' })), { savedSpecs: ['file:plugin-archives/saved.tgz'] })
    const kept = readdirSync(archives)
    expect(kept).toEqual(expect.arrayContaining(['saved.tgz', 'recent.tgz']))
    expect(kept).not.toContain('old.tgz')
    expect(kept).toHaveLength(4)
  })
})
