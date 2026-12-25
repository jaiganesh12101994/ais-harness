import { createServer, type Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import { Context } from '@deepseek-ai/cordis'
import WebRuntime from '@deepseek-ai/dsh-web'
import { afterEach, describe, expect, it, vi } from 'vitest'
import * as providers from '../src/index.ts'

const servers: Server[] = []
const contexts: Context[] = []
afterEach(async () => {
  vi.unstubAllGlobals()
  vi.unstubAllEnvs()
  await Promise.all(contexts.splice(0).map(ctx => ctx.fiber.dispose()))
  await Promise.all(servers.splice(0).map(server => new Promise(resolve => server.close(resolve))))
})

/** Mount the web service with the providers and a credential store holding `keys`. */
async function mount(searchProvider: string | undefined, config: object = {}, keys: Record<string, string> = {}) {
  const ctx = new Context()
  contexts.push(ctx)
  ctx.provide('credentials', {
    resolve: (ref: string) => Promise.resolve(keys[ref] === undefined ? undefined : { value: keys[ref] }),
    describe: (ref: string) => Promise.resolve({ configured: keys[ref] !== undefined, writable: true }),
  } as never)
  await ctx.plugin(WebRuntime, searchProvider === undefined ? {} : { searchProvider }).await()
  await ctx.plugin(providers, config).await()
  return ctx.web
}

/** Answer every request with one response and keep the requests. */
function stubFetch(body: unknown, status = 200) {
  const fetch = vi.fn((_url: URL, _init: RequestInit) => Promise.resolve(
    new Response(typeof body === 'string' ? body : JSON.stringify(body), { status }),
  ))
  vi.stubGlobal('fetch', fetch)
  return fetch
}

async function listen(handler: Parameters<typeof createServer>[1]): Promise<string> {
  const server = createServer(handler as never)
  servers.push(server)
  await new Promise<void>((resolve) => { server.listen(0, '127.0.0.1', resolve) })
  return `http://127.0.0.1:${String((server.address() as AddressInfo).port)}`
}

const KEYS = { BRAVE_SEARCH_API_KEY: 'brave-secret', TAVILY_API_KEY: ' tvly-secret ' }

describe('web-search-providers', () => {
  it('lists the three providers and never selects one automatically', async () => {
    const web = await mount(undefined, { searxngBaseURL: 'http://localhost:8080' }, KEYS)
    expect(web.listProviders().search.map(({ id, title }) => [id, title])).toEqual([
      ['brave', 'Brave Search'], ['tavily', 'Tavily'], ['searxng', 'SearXNG'],
    ])
    await expect(web.search({ query: 'q' })).rejects.toMatchObject({ code: 'WEB_PROVIDER_UNAVAILABLE' })
  })

  it('searches Brave with the key in its header and maps the results', async () => {
    const fetch = stubFetch({ web: { results: [
      { url: 'https://a.test/', title: 'A', description: 'About A', page_age: '2026-01-02T03:04:05' },
      { url: 'https://b.test/', title: 'B', page_age: 'someday' },
    ] } })
    const web = await mount('brave', {}, KEYS)
    await expect(web.search({ query: 'a & b', maxResults: 50 })).resolves.toEqual({ truncated: false, sources: [
      { url: 'https://a.test/', title: 'A', snippet: 'About A', publishedAt: '2026-01-02T03:04:05' },
      { url: 'https://b.test/', title: 'B' },
    ] })
    const [url, init] = fetch.mock.calls[0]!
    expect(url.origin + url.pathname).toBe('https://api.search.brave.com/res/v1/web/search')
    expect(Object.fromEntries(url.searchParams)).toEqual({ q: 'a & b', count: '20', result_filter: 'web', text_decorations: 'false' })
    expect(init).toMatchObject({ method: 'GET', redirect: 'error', headers: { 'x-subscription-token': 'brave-secret' } })
  })

  it('reads a Brave response without web results as an empty search', async () => {
    stubFetch({ type: 'search' })
    await expect((await mount('brave', {}, KEYS)).search({ query: 'q' })).resolves.toEqual({ sources: [], truncated: false })
  })

  it('searches Tavily with a trimmed bearer key and converts its dates', async () => {
    const fetch = stubFetch({ results: [
      { url: 'https://t.test/', title: 'T', content: 'About T', published_date: 'Tue, 11 Mar 2025 17:00:00 GMT' },
      { url: 'https://u.test/', title: 'U', content: '', published_date: null },
    ] })
    const web = await mount('tavily', {}, KEYS)
    await expect(web.search({ query: 'q', maxResults: 4 })).resolves.toEqual({ truncated: false, sources: [
      { url: 'https://t.test/', title: 'T', snippet: 'About T', publishedAt: '2025-03-11T17:00:00.000Z' },
      { url: 'https://u.test/', title: 'U' },
    ] })
    const [url, init] = fetch.mock.calls[0]!
    expect(url.href).toBe('https://api.tavily.com/search')
    expect(init).toMatchObject({ method: 'POST', redirect: 'error', headers: { authorization: 'Bearer tvly-secret' } })
    expect(JSON.parse(init.body as string)).toEqual({ query: 'q', max_results: 4, include_published_date: true })
  })

  it('searches a real SearXNG-shaped server under its path prefix and skips results without a page', async () => {
    const seen: string[] = []
    const origin = await listen((request, response) => {
      seen.push(request.url ?? '')
      response.setHeader('content-type', 'application/json')
      response.end(JSON.stringify({ query: 'q', results: [
        { url: 'https://s.test/', title: 'S', content: 'About S', publishedDate: '2026-02-03T00:00:00' },
        { url: 'magnet:?xt=1', title: 'M' }, { url: null, title: 'N' }, { url: 'https://v.test/', publishedDate: null },
      ] }))
    })
    const web = await mount('searxng', { searxngBaseURL: ` ${origin}/searx/ ` })
    await expect(web.search({ query: 'தமிழ் q' })).resolves.toEqual({ truncated: false, sources: [
      { url: 'https://s.test/', title: 'S', snippet: 'About S', publishedAt: '2026-02-03T00:00:00' }, { url: 'https://v.test/' },
    ] })
    const requested = new URL(seen[0]!, origin)
    expect(requested.pathname).toBe('/searx/search')
    expect(Object.fromEntries(requested.searchParams)).toEqual({ q: 'தமிழ் q', format: 'json' })
  })

  it('reports readiness from the stored key or address of the selected provider', async () => {
    for (const id of ['brave', 'tavily', 'searxng']) await expect((await mount(id)).searchReady()).resolves.toBe(false)
    for (const id of ['brave', 'tavily']) await expect((await mount(id, {}, KEYS)).searchReady()).resolves.toBe(true)
    await expect((await mount('searxng', { searxngBaseURL: 'http://localhost:8080' })).searchReady()).resolves.toBe(true)
  })

  it.each([
    ['brave', {}, 'WEB_PROVIDER_CREDENTIAL_MISSING', 'BRAVE_SEARCH_API_KEY'],
    ['tavily', { tavilyApiKeyEnv: 'MY_KEY' }, 'WEB_PROVIDER_CREDENTIAL_MISSING', 'MY_KEY'],
    ['searxng', {}, 'WEB_PROVIDER_MISCONFIGURED', 'http or https address'],
    ['searxng', { searxngBaseURL: 'file:///etc' }, 'WEB_PROVIDER_MISCONFIGURED', 'http or https address'],
    ['searxng', { searxngBaseURL: 'https://user:pw@s.test' }, 'WEB_PROVIDER_MISCONFIGURED', 'http or https address'],
  ])('sends nothing for %s with %o', async (id, config, code, message) => {
    const fetch = stubFetch({})
    await expect((await mount(id, config)).search({ query: 'q' })).rejects.toMatchObject({ code, message: expect.stringContaining(message) as string })
    expect(fetch).not.toHaveBeenCalled()
  })

  it('refuses a malformed key without repeating it', async () => {
    const fetch = stubFetch({})
    const failure: unknown = await (await mount('brave', {}, { BRAVE_SEARCH_API_KEY: 'bad\nkey' })).search({ query: 'q' }).catch((error: unknown) => error)
    expect(failure).toMatchObject({ code: 'WEB_PROVIDER_MISCONFIGURED' })
    expect(String(failure)).not.toContain('bad')
    expect(fetch).not.toHaveBeenCalled()
  })

  it.each([
    ['brave', 422, { error: { detail: 'The provided API key is invalid.' } }, 'HTTP 422: The provided API key is invalid. Shorten'],
    ['brave', 401, {}, 'check the Brave Search API key'],
    ['brave', 429, {}, 'quota limit'],
    ['brave', 500, 'oops', 'HTTP 500.'],
    ['tavily', 401, { detail: { error: 'Unauthorized' } }, 'HTTP 401: Unauthorized. Guide the user to check the Tavily API key'],
    ['tavily', 432, {}, 'plan limit'],
    ['tavily', 500, [], 'HTTP 500.'],
    ['searxng', 403, '<html>', 'search.formats'],
    ['searxng', 429, '', 'their own server'],
    ['searxng', 502, { error: 'bad gateway' }, 'HTTP 502: bad gateway.'],
  ])('explains a %s HTTP %i failure', async (id, status, body, message) => {
    stubFetch(body, status)
    const web = await mount(id, { searxngBaseURL: 'http://localhost:8080' }, KEYS)
    await expect(web.search({ query: 'q' })).rejects.toMatchObject({ code: 'WEB_PROVIDER_ERROR', message: expect.stringContaining(message) as string })
  })

  it.each([
    ['brave', null], ['brave', { web: 1 }], ['tavily', null], ['tavily', { results: [1] }], ['searxng', null], ['searxng', '<html>'],
  ])('rejects a %s success body of %o', async (id, body) => {
    stubFetch(body)
    const web = await mount(id, { searxngBaseURL: 'http://localhost:8080' }, KEYS)
    await expect(web.search({ query: 'q' })).rejects.toMatchObject({ code: 'WEB_PROVIDER_ERROR', message: expect.stringContaining('without valid search results') as string })
  })

  it('never contacts a redirect target', async () => {
    let reached = false
    const target = await listen((_request, response) => { reached = true; response.end('{"results":[]}') })
    const origin = await listen((_request, response) => { response.writeHead(302, { location: target }).end() })
    const web = await mount('searxng', { searxngBaseURL: origin })
    await expect(web.search({ query: 'q' })).rejects.toMatchObject({ code: 'WEB_PROVIDER_ERROR' })
    expect(reached).toBe(false)
  })

  it('reports cancellation before, during, and after the response starts', async () => {
    const origin = await listen((request, response) => {
      if (request.url?.includes('body') === true) { response.writeHead(200); response.write('{') }
    })
    const web = await mount('searxng', { searxngBaseURL: origin })
    await expect(web.search({ query: 'q' }, AbortSignal.abort())).rejects.toMatchObject({ code: 'WEB_ABORTED' })
    for (const query of ['headers', 'body']) {
      await expect(web.search({ query }, AbortSignal.timeout(150))).rejects.toMatchObject({ code: 'WEB_ABORTED' })
    }
  })
})
