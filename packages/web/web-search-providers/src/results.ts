/**
 * Projection of Brave, Tavily, and SearXNG responses into the web service's sources.
 * @module @deepseek-ai/dsh-web-search-providers/results
 */
import type { WebSearchResult, WebSearchSource } from '@deepseek-ai/dsh-web'
import { invalidResponse, isRecord } from './request.ts'

/** Response field names of one service's results. */
interface ResultFields {
  readonly snippet: string
  readonly date: string
}

/**
 * Project a Brave Web Search response. Brave omits `web` when no web page matches.
 * @param body - untrusted response JSON.
 * @returns the sources in provider order.
 */
export function mapBraveResponse(body: unknown): WebSearchResult {
  if (!isRecord(body)) throw invalidResponse('Brave Search')
  if (body.web === undefined || body.web === null) return { sources: [], truncated: false }
  return mapResults('Brave Search', isRecord(body.web) ? body.web.results : undefined, { snippet: 'description', date: 'page_age' })
}

/**
 * Project a Tavily Search response.
 * @param body - untrusted response JSON.
 * @returns the sources in provider order.
 */
export function mapTavilyResponse(body: unknown): WebSearchResult {
  return mapResults('Tavily', isRecord(body) ? body.results : undefined, { snippet: 'content', date: 'published_date' })
}

/**
 * Project a SearXNG JSON response.
 * @param body - untrusted response JSON.
 * @returns the sources in provider order.
 */
export function mapSearxngResponse(body: unknown): WebSearchResult {
  return mapResults('SearXNG', isRecord(body) ? body.results : undefined, { snippet: 'content', date: 'publishedDate' })
}

/** Keep every result with an HTTP(S) address; other result kinds, such as magnet links, have no page to cite. */
function mapResults(service: string, results: unknown, fields: ResultFields): WebSearchResult {
  if (!Array.isArray(results)) throw invalidResponse(service)
  const sources = results.flatMap((item: unknown): WebSearchSource[] => {
    if (!isRecord(item)) throw invalidResponse(service)
    const url = text(item.url)
    if (url === undefined || !/^https?:\/\//iu.test(url)) return []
    const title = text(item.title), snippet = text(item[fields.snippet]), publishedAt = isoDate(text(item[fields.date]))
    return [{
      url,
      ...title === undefined ? {} : { title },
      ...snippet === undefined ? {} : { snippet },
      ...publishedAt === undefined ? {} : { publishedAt },
    }]
  })
  return { sources, truncated: false }
}

function text(value: unknown): string | undefined {
  return typeof value === 'string' && value.length > 0 ? value : undefined
}

/** Keep an ISO date as sent, convert another parseable date, and drop the rest. */
function isoDate(value: string | undefined): string | undefined {
  if (value === undefined) return undefined
  const time = Date.parse(value)
  if (Number.isNaN(time)) return undefined
  return /^\d{4}-\d{2}-\d{2}/u.test(value) ? value : new Date(time).toISOString()
}
