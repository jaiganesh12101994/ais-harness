/**
 * Portable Windows mode. A `data` directory beside the executable keeps every file the application writes there.
 * `main.ts` imports this module first: other modules read `userData` and `DSH_HOME` while they load.
 */

import { existsSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { app } from 'electron'

/** Electron operations and process facts that portable mode needs. */
export interface PortableLaunch {
  readonly application: { readonly isPackaged: boolean; setPath(name: 'userData', path: string): void }
  readonly platform: NodeJS.Platform
  readonly executable: string
  readonly environment: NodeJS.ProcessEnv
}

/**
 * Redirect application data when the packaged Windows executable has a `data` directory beside it.
 * @param launch - Current application and process.
 * @returns true when this launch keeps its data beside the executable.
 */
export function configurePortableData(launch: PortableLaunch): boolean {
  if (launch.platform !== 'win32' || !launch.application.isPackaged) return false
  const data = join(dirname(launch.executable), 'data')
  if (!existsSync(data)) return false
  launch.application.setPath('userData', join(data, 'app'))
  // The Host and its children inherit this process environment.
  launch.environment.DSH_HOME = join(data, 'home')
  return true
}

/** Whether this launch is portable; portable launches register nothing with Windows. */
export const portable = configurePortableData({
  application: app, platform: process.platform, executable: process.execPath, environment: process.env,
})
