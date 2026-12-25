/**
 * One bounded JSON request to a search service, with the failures every provider reports the same way.
 * @module @deepseek-ai/dsh-web-search-providers/request
 */
import { WebError } from '@deepseek-ai/dsh-web'

/** One search request, already carrying its credential. */
export interface SearchRequest {
  /** Display name of the service, used in failures. */
  readonly service: string
  /** Complete request URL. */
  readonly url: URL
  /** Method, headers, and body; redirects and cancellation are set here. */
  readonly init: { readonly method: 'GET' | 'POST'; readonly headers: Record<string, string>; readonly body?: string }
  /** What the user should do about an HTTP failure, by status; other statuses have no known remedy. */
  readonly recovery: Readonly<Record<number, string>>
}

/**
 * Send one search and return its decoded JSON body. Redirects are rejected, so a credential never reaches
 * another origin.
 * @param request - the request to send.
 * @param signal - caller cancellation.
 * @returns the untrusted response JSON.
 * @throws {@link WebError} `WEB_ABORTED` on cancellation, and `WEB_PROVIDER_ERROR` for transport, HTTP, and
 *   body failures.
 */
export async function requestJson(request: SearchRequest, signal?: AbortSignal): Promise<unknown> {
  const { service, url, init, recovery } = request
  if (isAborted(signal)) throw aborted(service, signal)
  let response: Response
  try {
    response = await fetch(url, { ...init, redirect: 'error', ...signal === undefined ? {} : { signal } })
  } catch (error: unknown) {
    if (isAborted(signal)) throw aborted(service, signal)
    throw new WebError(
      `${service} could not be reached at ${url.origin}. Guide the user to check the connection and the address.`,
      'WEB_PROVIDER_ERROR', { cause: error },
    )
  }
  let body: unknown
  let bodyError: unknown
  try {
    body = await response.json()
  } catch (error: unknown) {
    if (isAborted(signal)) throw aborted(service, signal)
    bodyError = error
  }
  if (!response.ok) {
    const detail = failureDetail(body)
    const remedy = recovery[response.status]
    throw new WebError(
      `${service} answered HTTP ${String(response.status)}${detail === undefined ? '' : `: ${detail}`}.${remedy === undefined ? '' : ` ${remedy}`}`,
      'WEB_PROVIDER_ERROR',
    )
  }
  if (bodyError !== undefined) throw invalidResponse(service, bodyError)
  return body
}

/**
 * The failure for a success response that does not hold search results.
 * @param service - display name of the service.
 * @param cause - the decoding failure, when one exists.
 * @returns the provider failure.
 */
export function invalidResponse(service: string, cause?: unknown): WebError {
  return new WebError(`${service} returned a response without valid search results.`, 'WEB_PROVIDER_ERROR', { cause })
}

/**
 * Narrow untrusted JSON to an object.
 * @param value - the value to inspect.
 * @returns whether the value is a non-null object.
 */
export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

/** Read cancellation afresh; it can change during an await. */
function isAborted(signal: AbortSignal | undefined): boolean {
  return signal?.aborted === true
}

function aborted(service: string, signal: AbortSignal | undefined): WebError {
  return new WebError(`${service} search aborted`, 'WEB_ABORTED', { cause: signal?.reason })
}

/** Longest service-written failure text passed on. */
const DETAIL_MAX_CHARS = 300

/** Read the message of a Brave (`error.detail`) or Tavily (`detail.error`) failure body. */
function failureDetail(body: unknown): string | undefined {
  if (!isRecord(body)) return undefined
  const candidates = [
    isRecord(body.error) ? body.error.detail : body.error,
    isRecord(body.detail) ? body.detail.error : body.detail,
  ]
  return candidates.find(value => typeof value === 'string' && value.length > 0)?.toString().slice(0, DETAIL_MAX_CHARS).replace(/\.+$/u, '')
}
