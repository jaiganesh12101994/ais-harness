/**
 * Lists the models of an Ollama or LM Studio server on this computer through that server's own API.
 * Their OpenAI-compatible listings name every installed model without its kind or context length, so
 * an embedding model would be offered for conversation and every model would be sized by a guess.
 * @see [Discover models from endpoints](../README.md#discover-models-from-endpoints)
 * @module dsh-llm-pi-ai/local-servers
 */

import { LlmError } from '@deepseek-ai/dsh-llm'
import type { LlmDiscoveredModel } from '@deepseek-ai/dsh-llm'
import { readBounded } from './bounded-body.ts'

/** Default ports of the two servers; a server on another port is read through its OpenAI-compatible listing. */
const OLLAMA_PORT = '11434'
const LM_STUDIO_PORT = '1234'

/**
 * Context length assumed for a model that is not loaded with a larger one. Both servers choose the
 * running length themselves, often 4,096, and no listing reports it before the model loads. Ollama
 * recommends at least this length for agents, and the Models page asks the user to set it.
 */
const AGENT_CONTEXT = 64_000

/** Time one local request may take before the server counts as not answering. */
const LOCAL_TIMEOUT_MS = 5_000

/** Model details requested from Ollama at the same time. */
const DETAIL_BATCH = 8

type JsonObject = Readonly<Record<string, unknown>>

/** The value as an object, or an empty one when it is anything else. */
function objectOf(value: unknown): JsonObject {
  return typeof value === 'object' && value !== null && !Array.isArray(value) ? value as JsonObject : {}
}

/** The object entries of an array, or `undefined` when the value is not an array. */
function rowsOf(value: unknown): readonly JsonObject[] | undefined {
  return Array.isArray(value) ? (value as readonly unknown[]).map(objectOf) : undefined
}

function textOf(value: unknown): string | undefined {
  return typeof value === 'string' && value.length > 0 ? value : undefined
}

function sizeOf(value: unknown): number | undefined {
  return typeof value === 'number' && Number.isInteger(value) && value > 0 ? value : undefined
}

/** The context length to configure, never above what the model supports. */
function contextWindow(maximum: number | undefined, running: number | undefined): number {
  return Math.min(maximum ?? Number.POSITIVE_INFINITY, Math.max(running ?? 0, AGENT_CONTEXT))
}

function modelOf(id: string, name: string, context: number, vision: boolean): LlmDiscoveredModel {
  return { id, name, contextWindow: context, inputModalities: vision ? ['text', 'image'] : ['text'] }
}

/** Reads one JSON reply; `undefined` when this server does not answer the address with JSON. */
type ReadLocal = (path: string, body?: JsonObject) => Promise<unknown>

/**
 * Ollama models that can hold a conversation and call tools. A model served from Ollama's cloud is
 * left out, because this listing is offered as models that run on this computer.
 */
async function ollamaModels(read: ReadLocal): Promise<LlmDiscoveredModel[] | undefined> {
  const installed = rowsOf(objectOf(await read('/api/tags')).models)
  if (installed === undefined) return undefined
  const loaded = rowsOf(objectOf(await read('/api/ps')).models) ?? []
  const running = new Map(loaded.map(row => [textOf(row.name), sizeOf(row.context_length)]))
  const ids = installed.filter(row => textOf(row.remote_host) === undefined)
    .map(row => textOf(row.name)).filter(id => id !== undefined)
  const models: LlmDiscoveredModel[] = []
  for (let at = 0; at < ids.length; at += DETAIL_BATCH) {
    const batch = await Promise.all(ids.slice(at, at + DETAIL_BATCH).map(async (id) => {
      const detail = objectOf(await read('/api/show', { model: id }))
      const capabilities = detail.capabilities
      // A server too old to report capabilities gives no reason to hide the model.
      if (Array.isArray(capabilities) && !(capabilities.includes('completion') && capabilities.includes('tools'))) return []
      const info = objectOf(detail.model_info)
      const maximum = sizeOf(info[`${textOf(info['general.architecture']) ?? ''}.context_length`])
      const vision = Array.isArray(capabilities) && capabilities.includes('vision')
      return [modelOf(id, id, contextWindow(maximum, running.get(id)), vision)]
    }))
    models.push(...batch.flat())
  }
  return models
}

/** LM Studio's current listing, which names each model by `key`. */
function currentLmStudioModels(rows: readonly JsonObject[]): LlmDiscoveredModel[] {
  return rows.flatMap((row) => {
    const id = textOf(row.key)
    if (id === undefined || row.type !== 'llm') return []
    const instance = rowsOf(row.loaded_instances)?.[0]
    const running = sizeOf(objectOf(instance?.config).context_length)
    const context = contextWindow(sizeOf(row.max_context_length), running)
    return [modelOf(id, textOf(row.display_name) ?? id, context, objectOf(row.capabilities).vision === true)]
  })
}

/** The listing of LM Studio releases before `/api/v1`. */
function earlierLmStudioModels(rows: readonly JsonObject[]): LlmDiscoveredModel[] {
  return rows.flatMap((row) => {
    const id = textOf(row.id)
    if (id === undefined || (row.type !== 'llm' && row.type !== 'vlm')) return []
    const context = contextWindow(sizeOf(row.max_context_length), sizeOf(row.loaded_context_length))
    return [modelOf(id, id, context, row.type === 'vlm')]
  })
}

async function lmStudioModels(read: ReadLocal): Promise<LlmDiscoveredModel[] | undefined> {
  const current = rowsOf(objectOf(await read('/api/v1/models')).models)
  if (current !== undefined) return currentLmStudioModels(current)
  const earlier = rowsOf(objectOf(await read('/api/v0/models')).data)
  return earlier === undefined ? undefined : earlierLmStudioModels(earlier)
}

/**
 * List the conversation models of a local Ollama or LM Studio server.
 * @param baseURL - the endpoint being configured.
 * @param apiKey - the key to authenticate with, when the server asks for one.
 * @param signal - caller cancellation.
 * @returns the usable models, or `undefined` when the endpoint is not one of these servers or does
 *   not answer its own API, so the caller reads the OpenAI-compatible listing instead.
 * @throws LlmError when the caller cancels.
 */
export async function discoverLocalServer(
  baseURL: string,
  apiKey: string | undefined,
  signal: AbortSignal | undefined,
): Promise<readonly LlmDiscoveredModel[] | undefined> {
  if (!URL.canParse(baseURL)) return undefined
  const { protocol, hostname, port, origin } = new URL(baseURL)
  if (protocol !== 'http:' || !['127.0.0.1', 'localhost', '[::1]'].includes(hostname)) return undefined
  if (port !== OLLAMA_PORT && port !== LM_STUDIO_PORT) return undefined
  const read: ReadLocal = async (path, body) => {
    const timeout = AbortSignal.timeout(LOCAL_TIMEOUT_MS)
    try {
      const response = await fetch(`${origin}${path}`, {
        method: body === undefined ? 'GET' : 'POST',
        headers: {
          'accept': 'application/json',
          ...body === undefined ? {} : { 'content-type': 'application/json' },
          ...apiKey === undefined ? {} : { authorization: `Bearer ${apiKey}` },
        },
        ...body === undefined ? {} : { body: JSON.stringify(body) },
        redirect: 'error',
        signal: signal === undefined ? timeout : AbortSignal.any([signal, timeout]),
      })
      if (!response.ok) {
        await response.body?.cancel()
        return undefined
      }
      const answer: unknown = JSON.parse(await readBounded(response, `${origin}${path}`))
      return answer
    } catch (error: unknown) {
      if (signal?.aborted) throw new LlmError('model discovery aborted by caller', 'ABORTED', { cause: error })
      // Not answering this address only means the general listing decides, and that reports the failure.
      return undefined
    }
  }
  return port === OLLAMA_PORT ? await ollamaModels(read) : await lmStudioModels(read)
}
