/** Sending a plugin ZIP chosen in the install dialog to the Host, which checks it and answers with an installable spec. */
import type { PluginZipAnswer } from '@deepseek-ai/dsh-api-remotes/client'

/** The Host route receiving a plugin ZIP, relative to the application base. */
const PLUGIN_ZIP_ROUTE = 'api/plugin-manager/zip'

/** Page global carrying the transport of a shell whose Host runs in another execution context, absent in the served web app. */
interface PageTransportGlobal {
  __DSH_TRANSPORT__?: { fetch?: (input: string | URL, init: RequestInit) => Promise<Response> }
}

/**
 * Send one ZIP to the Host.
 * @param file - the archive chosen in the browser.
 * @param signal - aborts the upload.
 * @returns the Host's answer.
 * @throws {Error} when the request fails or the Host answers with an HTTP error.
 */
export async function uploadPluginZip(file: Blob, signal: AbortSignal): Promise<PluginZipAnswer> {
  const send = (globalThis as PageTransportGlobal).__DSH_TRANSPORT__?.fetch ?? ((input, init) => fetch(input, init))
  const response = await send(new URL(PLUGIN_ZIP_ROUTE, document.baseURI).href, {
    method: 'POST', body: file, headers: { 'content-type': 'application/octet-stream' }, signal,
  })
  if (!response.ok) throw /* plain-error: transport failure shown in the dialog as written */ new Error(`HTTP ${response.status}: ${await response.text()}`)
  return await response.json() as PluginZipAnswer
}
