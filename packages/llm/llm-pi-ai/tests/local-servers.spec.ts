import { afterEach, describe, expect, it, vi } from 'vitest'
import { discoverModels } from '../src/discovery.ts'

const OLLAMA = 'http://127.0.0.1:11434/v1'
const LM_STUDIO = 'http://127.0.0.1:1234/v1'

interface Call { url: string; init: RequestInit }

/** Answer requests by URL path; a missing path is a 404, and an Error is a failed connection. */
function serve(replies: Readonly<Record<string, unknown>>): Call[] {
  const calls: Call[] = []
  vi.stubGlobal('fetch', vi.fn(async (input: string, init: RequestInit) => {
    calls.push({ url: input, init })
    const path = new URL(input).pathname
    const model = typeof init.body === 'string' ? (JSON.parse(init.body) as { model: string }).model : undefined
    const reply = replies[model === undefined ? path : `${path} ${model}`]
    if (reply instanceof Error) throw reply
    return reply === undefined ? new Response('missing', { status: 404 }) : Response.json(reply)
  }))
  return calls
}

const paths = (calls: readonly Call[]): string[] => calls.map(call => new URL(call.url).pathname)
const ask = (baseURL: string, extra: object = {}) => discoverModels({ baseURL, api: 'openai-completions', ...extra })

afterEach(() => { vi.unstubAllGlobals() })

describe('Ollama', () => {
  it('lists the models that chat and call tools, with sizes and image input', async () => {
    serve({
      '/api/tags': { models: [
        { name: 'qwen:8b' }, { name: 'small:1b' }, { name: 'embed:latest' }, { name: 'notools:latest' },
        { name: 'old:latest' }, { name: 'big:cloud', remote_host: 'https://ollama.com' }, { name: 7 }, null,
      ] },
      '/api/ps': { models: [{ name: 'qwen:8b', context_length: 131_072 }, { name: 'old:latest', context_length: 4096 }] },
      '/api/show qwen:8b': {
        capabilities: ['completion', 'tools', 'vision'],
        model_info: { 'general.architecture': 'qwen', 'qwen.context_length': 262_144 },
      },
      '/api/show small:1b': {
        capabilities: ['completion', 'tools'],
        model_info: { 'general.architecture': 'small', 'small.context_length': 8192 },
      },
      '/api/show embed:latest': { capabilities: ['embedding'] },
      '/api/show notools:latest': { capabilities: ['completion'] },
      '/api/show old:latest': {},
    })
    await expect(ask(OLLAMA)).resolves.toEqual([
      { id: 'qwen:8b', name: 'qwen:8b', contextWindow: 131_072, inputModalities: ['text', 'image'] },
      { id: 'small:1b', name: 'small:1b', contextWindow: 8192, inputModalities: ['text'] },
      { id: 'old:latest', name: 'old:latest', contextWindow: 64_000, inputModalities: ['text'] },
    ])
  })

  it('works when the loaded-model list is unavailable, and reads more models than one batch', async () => {
    const models = Array.from({ length: 11 }, (_, at) => ({ name: `m${at}` }))
    serve({ '/api/tags': { models }, ...Object.fromEntries(models.map(({ name }) => [`/api/show ${name}`, {}])) })
    expect((await ask('http://localhost:11434/v1')).map(model => model.id)).toEqual(models.map(({ name }) => name))
  })
})

describe('LM Studio', () => {
  it('lists language models from the current API', async () => {
    const calls = serve({ '/api/v1/models': { models: [
      {
        type: 'llm', key: 'google/gemma', display_name: 'Gemma', max_context_length: 262_144,
        loaded_instances: [{ config: { context_length: 100_000 } }], capabilities: { vision: true },
      },
      { type: 'llm', key: 'plain', max_context_length: 131_072, loaded_instances: [{ config: { context_length: 4096 } }] },
      { type: 'embedding', key: 'nomic' },
      { type: 'llm' },
    ] } })
    await expect(ask(LM_STUDIO, { apiKey: 'local-key' })).resolves.toEqual([
      { id: 'google/gemma', name: 'Gemma', contextWindow: 100_000, inputModalities: ['text', 'image'] },
      { id: 'plain', name: 'plain', contextWindow: 64_000, inputModalities: ['text'] },
    ])
    expect(calls[0]?.init).toMatchObject({ redirect: 'error', headers: { authorization: 'Bearer local-key' } })
  })

  it('reads the earlier API when the current one is missing', async () => {
    serve({ '/api/v0/models': { data: [
      { id: 'vision', type: 'vlm', max_context_length: 32_768 },
      { id: 'text', type: 'llm', max_context_length: 131_072, loaded_context_length: 70_000 },
      { id: 'nomic', type: 'embeddings' }, { type: 'llm' },
    ] } })
    await expect(ask(LM_STUDIO)).resolves.toEqual([
      { id: 'vision', name: 'vision', contextWindow: 32_768, inputModalities: ['text', 'image'] },
      { id: 'text', name: 'text', contextWindow: 70_000, inputModalities: ['text'] },
    ])
  })
})

describe('other endpoints', () => {
  it('falls back to the general listing when the server does not answer its own API', async () => {
    for (const baseURL of [OLLAMA, LM_STUDIO]) {
      serve({ '/v1/models': { data: [{ id: 'other' }] } })
      await expect(ask(baseURL)).resolves.toEqual([{ id: 'other', name: 'other' }])
    }
  })

  it('asks only the general listing on other hosts, ports, and schemes', async () => {
    for (const baseURL of [
      'http://127.0.0.1:8080/v1', 'http://192.168.1.5:11434/v1', 'https://localhost:1234/v1', 'http://ollama.example:11434/v1',
    ]) {
      const calls = serve({ '/v1/models': { data: [] } })
      await ask(baseURL)
      expect(paths(calls)).toEqual(['/v1/models'])
    }
  })

  it('reports a stopped server and an unusable address as before', async () => {
    serve({ '/api/tags': new Error('refused'), '/v1/models': new Error('refused') })
    await expect(ask(OLLAMA)).rejects.toMatchObject({ code: 'DISCOVERY_FAILED' })
    serve({})
    vi.stubGlobal('fetch', vi.fn(() => Promise.reject(new TypeError('bad url'))))
    await expect(ask('not a url')).rejects.toMatchObject({ code: 'DISCOVERY_FAILED' })
  })

  it('honors caller cancellation', async () => {
    const controller = new AbortController()
    vi.stubGlobal('fetch', vi.fn(() => {
      controller.abort()
      return Promise.reject(new Error('aborted'))
    }))
    await expect(ask(OLLAMA, { signal: controller.signal })).rejects.toMatchObject({ code: 'ABORTED' })
  })
})
