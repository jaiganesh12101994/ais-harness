/** Archive an assembled Windows application as a portable ZIP that keeps its data beside the executable. */

import { execFile } from 'node:child_process'
import { mkdir, mkdtemp, readdir, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { promisify } from 'node:util'

const README = `AIS Harness portable

Extract the whole ZIP file, then run "AIS Harness.exe".
Your sessions, settings and API keys are saved in this "data" folder.
Keep this folder when you replace the application with a newer version.
`

/**
 * Create the portable ZIP.
 * @param options - Assembled application directory, output directory and artifact filename.
 * @returns Absolute path of the ZIP file.
 */
export async function packagePortable(options: { application: string; output: string; filename: string }): Promise<string> {
  const archive = join(options.output, options.filename)
  const staging = await mkdtemp(join(options.output, 'portable-'))
  try {
    await mkdir(join(staging, 'data'))
    await writeFile(join(staging, 'data', 'README.txt'), README.replaceAll('\n', '\r\n'))
    await rm(archive, { force: true })
    // The tar.exe that ships with Windows writes ZIP files; Git's GNU tar earlier on PATH does not.
    const tar = join(process.env.SystemRoot ?? 'C:\\Windows', 'System32', 'tar.exe')
    await promisify(execFile)(tar, ['-a', '-cf', archive,
      '-C', options.application, ...await readdir(options.application), '-C', staging, 'data'], { windowsHide: true })
    return archive
  } finally {
    await rm(staging, { recursive: true, force: true })
  }
}
