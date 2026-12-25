/**
 * Registers Brave Search, Tavily, and SearXNG as web search providers. None is chosen automatically: a user
 * or deployment selects one through the web service's `searchProvider`.
 * @module @deepseek-ai/dsh-web-search-providers
 */
import type { Context, Volatile } from '@deepseek-ai/cordis'
import { credentialRef, credentialRefConfigured, normalizeApiKey, resolveCredentialRef } from '@deepseek-ai/dsh-credentials'
import { WebError, type WebSearchRequest } from '@deepseek-ai/dsh-web'
import z from '@deepseek-ai/schemastery'
import { requestJson } from './request.ts'
import { mapBraveResponse, mapSearxngResponse, mapTavilyResponse } from './results.ts'

/** Cordis plugin name used by loader diagnostics. */
export const name = 'web-search-providers'

/** The web service the providers register into. */
export const inject = ['web']

/** Settings read by the next search, without registering the providers again. */
export interface Config {
  /** Credential reference of the Brave Search API key. */
  braveApiKeyEnv: Volatile<string>
  /** Credential reference of the Tavily API key. */
  tavilyApiKeyEnv: Volatile<string>
  /** Address of the SearXNG instance, including any path prefix; `/search` is appended. */
  searxngBaseURL: Volatile<string | undefined>
}

export const Config = z.object({
  braveApiKeyEnv: z.string().role('credential-ref').default('BRAVE_SEARCH_API_KEY').volatile(),
  tavilyApiKeyEnv: z.string().role('credential-ref').default('TAVILY_API_KEY').volatile(),
  searxngBaseURL: z.string().volatile(),
})

const BRAVE_ENDPOINT = 'https://api.search.brave.com/res/v1/web/search'
const TAVILY_ENDPOINT = 'https://api.tavily.com/search'

/** Results requested without a request bound. */
const DEFAULT_COUNT = 10
/** Most results Brave and Tavily return for one request. */
const MAX_COUNT = 20

const SETTINGS_PAGE = 'on the Web search and fetch settings page'

const BRAVE_KEY = `Guide the user to check the Brave Search API key ${SETTINGS_PAGE}.`
const BRAVE_RECOVERY = {
  401: BRAVE_KEY,
  403: BRAVE_KEY,
  404: BRAVE_KEY,
  422: `Shorten the query, or guide the user to check the Brave Search API key ${SETTINGS_PAGE}.`,
  429: 'The key reached its request or quota limit. Wait before searching again, or guide the user to check the Brave plan.',
}

const TAVILY_KEY = `Guide the user to check the Tavily API key ${SETTINGS_PAGE}.`
const TAVILY_LIMIT = 'The key reached its request or plan limit. Wait before searching again, or guide the user to check the Tavily plan.'
const TAVILY_RECOVERY = { 401: TAVILY_KEY, 403: TAVILY_KEY, 429: TAVILY_LIMIT, 432: TAVILY_LIMIT, 433: TAVILY_LIMIT }

const SEARXNG_RECOVERY = {
  403: 'The server does not allow JSON results. Guide the user to add "json" to search.formats in its settings.yml, or to use another server.',
  429: 'The server limits automated requests. Guide the user to use their own server.',
}

/**
 * Register the three providers.
 * @param ctx - plugin context owning the registrations.
 * @param config - live settings, read once per search.
 */
export function apply(ctx: Context, config: Config): void {
  ctx.web.registerSearchProvider({
    id: 'brave',
    title: 'Brave Search',
    description: {
      en: 'Uses your own Brave Search API key. Brave may charge for searches.',
      zh: '使用您自己的 Brave Search API Key。Brave 可能会对搜索收费。',
      ja: 'ご自身の Brave Search API キーを使用します。検索には Brave の料金がかかる場合があります。',
      es: 'Usa su propia clave de API de Brave Search. Brave puede cobrar por las búsquedas.',
      fr: 'Utilise votre propre clé API Brave Search. Brave peut facturer les recherches.',
      de: 'Verwendet Ihren eigenen API-Schlüssel für Brave Search. Brave kann Suchen berechnen.',
      ru: 'Использует ваш собственный ключ API Brave Search. Brave может взимать плату за поиск.',
      pt: 'Usa a sua própria chave de API do Brave Search. O Brave pode cobrar pelas pesquisas.',
    },
    explicitOnly: true,
    available: () => true,
    ready: () => credentialRefConfigured(ctx, credentialRef(config.braveApiKeyEnv.get())),
    search: async (request, signal) => {
      const key = await apiKey(ctx, 'Brave Search', config.braveApiKeyEnv.get())
      const url = new URL(BRAVE_ENDPOINT)
      url.search = new URLSearchParams({
        q: request.query, count: String(resultCount(request)), result_filter: 'web', text_decorations: 'false',
      }).toString()
      return mapBraveResponse(await requestJson({
        service: 'Brave Search',
        url,
        init: { method: 'GET', headers: { 'accept': 'application/json', 'x-subscription-token': key } },
        recovery: BRAVE_RECOVERY,
      }, signal))
    },
  })
  ctx.web.registerSearchProvider({
    id: 'tavily',
    title: 'Tavily',
    description: {
      en: 'Uses your own Tavily API key. Tavily may charge for searches.',
      zh: '使用您自己的 Tavily API Key。Tavily 可能会对搜索收费。',
      ja: 'ご自身の Tavily API キーを使用します。検索には Tavily の料金がかかる場合があります。',
      es: 'Usa su propia clave de API de Tavily. Tavily puede cobrar por las búsquedas.',
      fr: 'Utilise votre propre clé API Tavily. Tavily peut facturer les recherches.',
      de: 'Verwendet Ihren eigenen Tavily-API-Schlüssel. Tavily kann Suchen berechnen.',
      ru: 'Использует ваш собственный ключ API Tavily. Tavily может взимать плату за поиск.',
      pt: 'Usa a sua própria chave de API do Tavily. O Tavily pode cobrar pelas pesquisas.',
    },
    explicitOnly: true,
    available: () => true,
    ready: () => credentialRefConfigured(ctx, credentialRef(config.tavilyApiKeyEnv.get())),
    search: async (request, signal) => {
      const key = await apiKey(ctx, 'Tavily', config.tavilyApiKeyEnv.get())
      return mapTavilyResponse(await requestJson({
        service: 'Tavily',
        url: new URL(TAVILY_ENDPOINT),
        init: {
          method: 'POST',
          headers: { 'accept': 'application/json', 'authorization': `Bearer ${key}`, 'content-type': 'application/json' },
          body: JSON.stringify({ query: request.query, max_results: resultCount(request), include_published_date: true }),
        },
        recovery: TAVILY_RECOVERY,
      }, signal))
    },
  })
  ctx.web.registerSearchProvider({
    id: 'searxng',
    title: 'SearXNG',
    description: {
      en: 'Uses a SearXNG server you run or trust. No API key is needed.',
      zh: '使用您自己运行或信任的 SearXNG 服务器，无需 API Key。',
      ja: 'ご自身で運用している、または信頼できる SearXNG サーバーを使用します。API キーは不要です。',
      es: 'Usa un servidor SearXNG propio o de confianza. No necesita clave de API.',
      fr: 'Utilise un serveur SearXNG que vous gérez ou auquel vous faites confiance. Aucune clé API nécessaire.',
      de: 'Verwendet einen eigenen oder vertrauenswürdigen SearXNG-Server. Kein API-Schlüssel nötig.',
      ru: 'Использует ваш собственный или доверенный сервер SearXNG. Ключ API не нужен.',
      pt: 'Usa um servidor SearXNG seu ou de confiança. Não precisa de chave de API.',
    },
    explicitOnly: true,
    available: () => true,
    ready: () => Promise.resolve(searxngEndpoint(config.searxngBaseURL.get()) !== undefined),
    search: async (request, signal) => {
      const url = searxngEndpoint(config.searxngBaseURL.get())
      if (url === undefined) {
        throw new WebError(
          `SearXNG has no valid server address. Guide the user to enter an http or https address ${SETTINGS_PAGE}.`,
          'WEB_PROVIDER_MISCONFIGURED',
        )
      }
      url.search = new URLSearchParams({ q: request.query, format: 'json' }).toString()
      return mapSearxngResponse(await requestJson({
        service: 'SearXNG',
        url,
        init: { method: 'GET', headers: { accept: 'application/json' } },
        recovery: SEARXNG_RECOVERY,
      }, signal))
    },
  })
}

/** The result count one Brave or Tavily request asks for. */
function resultCount(request: WebSearchRequest): number {
  return Math.min(request.maxResults ?? DEFAULT_COUNT, MAX_COUNT)
}

/** Read and check one service's key, without including its value in any failure. */
async function apiKey(ctx: Context, service: string, reference: string): Promise<string> {
  const raw = await resolveCredentialRef(ctx, credentialRef(reference))
  if (raw === undefined) {
    throw new WebError(
      `${service} has no API key under ${JSON.stringify(reference)}. Guide the user to add one ${SETTINGS_PAGE}.`,
      'WEB_PROVIDER_CREDENTIAL_MISSING',
    )
  }
  const key = normalizeApiKey(raw)
  if (!key.ok) {
    throw new WebError(
      `The ${service} API key is empty or contains characters a key cannot hold. Guide the user to enter it again ${SETTINGS_PAGE}.`,
      'WEB_PROVIDER_MISCONFIGURED',
    )
  }
  return key.value
}

/** The search endpoint of a configured server, or undefined for an absent address or one that is not plain HTTP(S). */
function searxngEndpoint(baseURL: string | undefined): URL | undefined {
  const url = URL.parse(baseURL?.trim() ?? '')
  if (url === null || !['http:', 'https:'].includes(url.protocol) || url.username !== '' || url.password !== '') return undefined
  url.pathname = `${url.pathname.replace(/\/+$/u, '')}/search`
  url.hash = ''
  return url
}
