/**
 * Turning a plugin ZIP, such as one downloaded from GitHub, into the package tarball pnpm installs: the archive is
 * checked and unpacked, the one bundle package inside it is found, and that package is packed under the profile.
 * Nothing in the archive runs here.
 * @module @deepseek-ai/dsh-plugin-manager/plugin-zip
 */

import { createHash, randomUUID } from 'node:crypto'
import { existsSync } from 'node:fs'
import { mkdir, mkdtemp, readdir, rename, rm, stat, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { basename, dirname, join } from 'node:path'
import { bundlePatchFiles } from '@deepseek-ai/dsh-app-boot'
import type { DshPackageManifest } from '@deepseek-ai/dsh-package-manifest'
import { unzipSync } from 'fflate'
import semver from 'semver'
import { create } from 'tar'
import { InvalidInstallSpecError, parseInstallSpec } from './install-spec.ts'
import type { PluginZipAnswer, PluginZipProblem } from './types.ts'

/** The directory under a profile that keeps the tarballs its ZIP plugins are installed from. */
export const PLUGIN_ARCHIVES_DIR = 'plugin-archives'

/** Most files and directories one archive may list. */
const MAX_ENTRIES = 20_000
/** Age after which a tarball no dependency names is deleted; a younger one may belong to an installation in progress. */
const UNUSED_ARCHIVE_MS = 24 * 60 * 60 * 1000
/** Directories a package never ships, at any depth. */
const SKIPPED_DIRECTORIES = /(?:^|\/)(?:node_modules|\.git)\//
/** Characters and names Windows refuses in a file name; an archive holding one could not be unpacked everywhere. */
const UNPORTABLE_SEGMENT = /[<>:"|?*\\\x00-\x1f]|[. ]$|^(?:con|prn|aux|nul|com\d|lpt\d)(?:\.|$)/i
/** Dependency ranges that only resolve inside the plugin's own source workspace. */
const WORKSPACE_RANGE = /^(?:workspace|catalog|file|link|portal):/

/** What packing one ZIP needs from the profile. */
export interface PluginZipOptions {
  /** The profile directory the tarball is kept under. */
  readonly profileDir: string
  /** Names of packages that are already installed, which a ZIP cannot replace. */
  readonly installed: ReadonlySet<string>
  /** The values the profile manifest saves for its dependencies; a tarball none of them names may be deleted. */
  readonly savedSpecs: readonly string[]
  /** Largest total size of the unpacked files, in bytes. */
  readonly maxUnpackedBytes: number
}

/** An archive that cannot be installed; `message` is the diagnostic the page shows after its own sentence. */
class PluginZipError extends /* plain-error: caught in this module and answered as a typed refusal */ Error {
  constructor(readonly problem: PluginZipProblem, message: string) {
    super(message)
    this.name = 'PluginZipError'
  }
}

/** One package manifest inside the archive and the directory it describes, empty or ending in `/`. */
interface PackedPackage {
  readonly dir: string
  readonly manifest: DshPackageManifest
}

/** Read the archive's files, refusing one that is too large or that names a path outside its own directory. */
function readArchive(data: Uint8Array, maxUnpackedBytes: number): Map<string, Uint8Array> {
  let entries = 0
  let bytes = 0
  let unpacked: Record<string, Uint8Array>
  try {
    unpacked = unzipSync(data, {
      filter: ({ name, originalSize }) => {
        if (++entries > MAX_ENTRIES) throw new PluginZipError('too-large', `more than ${MAX_ENTRIES} files`)
        // Some Windows tools write backslashes between directories.
        const path = name.replaceAll('\\', '/')
        if (path.endsWith('/') || SKIPPED_DIRECTORIES.test(path)) return false
        if (path.split('/').some(part => part === '' || part === '.' || part === '..' || UNPORTABLE_SEGMENT.test(part))) {
          throw new PluginZipError('unsafe', name)
        }
        bytes += originalSize
        if (bytes > maxUnpackedBytes) throw new PluginZipError('too-large', `more than ${maxUnpackedBytes} bytes unpacked`)
        return true
      },
    })
  } catch (error) {
    if (error instanceof PluginZipError) throw error
    throw new PluginZipError('not-a-zip', error instanceof Error ? error.message : String(error))
  }
  return new Map(Object.entries(unpacked).map(([name, content]) => [name.replaceAll('\\', '/'), content]))
}

/** Every package manifest in the archive that parses as an object, the outermost first. */
function packagesIn(files: ReadonlyMap<string, Uint8Array>): PackedPackage[] {
  const found: PackedPackage[] = []
  for (const [path, content] of files) {
    if (basename(path) !== 'package.json') continue
    let manifest: unknown
    try {
      manifest = JSON.parse(new TextDecoder().decode(content).replace(/^\uFEFF/, ''))
    } catch (_error) {
      // A template or test fixture may be no JSON; only the plugin's own manifest matters.
      continue
    }
    if (typeof manifest !== 'object' || manifest === null) continue
    found.push({ dir: path.slice(0, -'package.json'.length), manifest: manifest as DshPackageManifest })
  }
  return found.sort((left, right) => left.dir.split('/').length - right.dir.split('/').length)
}

/** The one bundle the archive holds: its outermost package when that is a bundle, otherwise the only bundle below it. */
function bundleIn(files: ReadonlyMap<string, Uint8Array>): PackedPackage {
  const packages = packagesIn(files)
  const bundles = packages.filter(item => item.manifest.dsh?.bundle !== undefined)
  const outermost = packages[0]
  const depthOf = (item: PackedPackage): number => item.dir.split('/').length
  // Packages beside the outermost one are equals, so none of them stands for the whole archive.
  if (outermost !== undefined && outermost === bundles[0]
    && packages.filter(item => depthOf(item) === depthOf(outermost)).length === 1) return outermost
  const [bundle, ...others] = bundles
  if (bundle === undefined) throw new PluginZipError('no-plugin', outermost === undefined ? 'no package.json' : 'no package.json declares dsh.bundle')
  if (others.length > 0) throw new PluginZipError('several-plugins', bundles.map(item => item.manifest.name ?? item.dir).join(', '))
  return bundle
}

/** The files an `exports` target can resolve to at run time, leaving out type declarations. */
function exportTargets(target: unknown): string[] {
  if (typeof target === 'string') return [target]
  if (Array.isArray(target)) return target.flatMap(exportTargets)
  if (typeof target !== 'object' || target === null) return []
  return Object.entries(target).flatMap(([condition, value]) => condition === 'types' ? [] : exportTargets(value))
}

/** Refuse a source copy: one whose declared entry files are missing, or whose dependencies need its workspace. */
function assertRunnable({ dir, manifest }: PackedPackage, files: ReadonlyMap<string, Uint8Array>): void {
  const holds = (path: string): boolean => files.has(dir + path.replace(/^\.\//, ''))
  // The manifest is untrusted JSON, so its declared types are only what a valid package holds.
  const { exports: exported, main } = manifest as { exports?: unknown; main?: unknown }
  const subpaths = typeof exported === 'object' && exported !== null && !Array.isArray(exported)
    && Object.keys(exported).some(key => key.startsWith('.')) ? exported as Record<string, unknown> : { '.': exported ?? main }
  for (const entry of ['.', './client']) {
    const targets = exportTargets(subpaths[entry])
    if (targets.length > 0 && !targets.some(holds)) throw new PluginZipError('not-built', targets.join(', '))
  }
  const { dependencies, optionalDependencies, peerDependencies } = manifest
  const ranges: Record<string, unknown> = { ...peerDependencies, ...optionalDependencies, ...dependencies }
  for (const [name, range] of Object.entries(ranges)) {
    if (typeof range === 'string' && WORKSPACE_RANGE.test(range)) throw new PluginZipError('not-built', `${name}: ${range}`)
  }
  const bundle = manifest.dsh?.bundle
  /* v8 ignore next -- bundleIn returns only a package that declares a bundle */
  if (bundle === undefined) return
  let patches: string[]
  try {
    patches = bundlePatchFiles(bundle)
  } catch (error) {
    throw new PluginZipError('no-plugin', (error as Error).message)
  }
  const missing = patches.filter(path => !holds(path))
  if (missing.length > 0) throw new PluginZipError('not-built', missing.join(', '))
}

/** The package's name and version, refusing what pnpm would. */
function identityOf(manifest: DshPackageManifest): { name: string; version: string } {
  const { name, version } = manifest as { name?: unknown; version?: unknown }
  if (typeof name !== 'string') throw new PluginZipError('no-plugin', 'the package.json names no package')
  try {
    const parsed = parseInstallSpec(name)
    if (parsed.kind !== 'registry' || parsed.name !== name) throw new InvalidInstallSpecError(name, 'not a package name')
  } catch (error) {
    if (!(error instanceof InvalidInstallSpecError)) throw error
    throw new PluginZipError('no-plugin', `${name}: ${error.reason}`)
  }
  if (typeof version !== 'string' || semver.valid(version) === null) throw new PluginZipError('no-plugin', `${name} declares no valid version`)
  return { name, version }
}

/** Delete old tarballs that no saved dependency names; one that cannot be deleted stays for the next ZIP. */
async function pruneArchives(directory: string, savedSpecs: readonly string[]): Promise<void> {
  for (const file of await readdir(directory)) {
    const path = join(directory, file)
    if (savedSpecs.some(spec => spec.includes(file))) continue
    try {
      if (Date.now() - (await stat(path)).mtimeMs > UNUSED_ARCHIVE_MS) await rm(path)
    } catch (_error) {
      // Another process may be reading or deleting it.
    }
  }
}

/**
 * Check a plugin ZIP and pack its bundle as a tarball under the profile. The ZIP may hold the package directly, in
 * GitHub's `<repository>-<branch>` directory, or as the only bundle of a repository with several packages.
 * @param data - the complete archive.
 * @param options - the profile, its installed packages, and the unpacked size limit.
 * @returns the tarball to install with the package's name and version, or why the archive is refused.
 */
export async function packPluginZip(data: Uint8Array, options: PluginZipOptions): Promise<PluginZipAnswer> {
  try {
    const files = readArchive(data, options.maxUnpackedBytes)
    const bundle = bundleIn(files)
    const { name, version } = identityOf(bundle.manifest)
    if (options.installed.has(name)) throw new PluginZipError('already-installed', name)
    assertRunnable(bundle, files)
    const directory = join(options.profileDir, PLUGIN_ARCHIVES_DIR)
    await mkdir(directory, { recursive: true })
    await pruneArchives(directory, options.savedSpecs)
    const digest = createHash('sha256').update(data).digest('hex').slice(0, 12)
    const path = join(directory, `${name.replace(/^@/, '').replace('/', '-')}-${version.replace('+', '-')}-${digest}.tgz`)
    if (!existsSync(path)) await packFiles(files, bundle.dir, path)
    return { status: 'accepted', spec: path, name, version }
  } catch (error) {
    if (!(error instanceof PluginZipError)) throw error
    return { status: 'refused', problem: error.problem, reason: error.message }
  }
}

/** Pack the files below one archive directory in npm's `package/` layout, publishing the tarball only once complete. */
async function packFiles(files: ReadonlyMap<string, Uint8Array>, dir: string, path: string): Promise<void> {
  const staging = await mkdtemp(join(tmpdir(), 'ais-plugin-zip-'))
  const partial = `${path}.${randomUUID()}.tmp`
  try {
    for (const [file, content] of files) {
      if (!file.startsWith(dir)) continue
      const target = join(staging, 'package', file.slice(dir.length))
      await mkdir(dirname(target), { recursive: true })
      await writeFile(target, content)
    }
    await create({ gzip: true, portable: true, cwd: staging, file: partial }, ['package'])
    await rename(partial, path)
  } finally {
    await rm(partial, { force: true })
    await rm(staging, { recursive: true, force: true })
  }
}
