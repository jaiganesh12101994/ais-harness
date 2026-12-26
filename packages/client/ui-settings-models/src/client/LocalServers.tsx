/**
 * Offers the Ollama and LM Studio servers running beside the Host as ready-made providers. The Host
 * asks each server's standard address, so a page opened from another device still finds the models of
 * the computer that will run them.
 * @see [Models on this computer](../../README.md#models-on-this-computer)
 */

import { useCallback, useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import type { LlmDiscoveredModel, SettingsNamespaceView } from '@deepseek-ai/dsh-api-remotes/client'
import type { JsonValue } from '@deepseek-ai/dsh-util-values'
import { adopt } from './ModelListEditor.tsx'
import type { ModelsOperations } from './operations.ts'
import { PI_AI_ADAPTER_NS } from './store.ts'
import type { en } from './locales.ts'
import styles from './ModelsSection.module.css'

/** The protocol both servers speak. */
export const LOCAL_SERVER_PROTOCOL = 'openai-completions'

/** Largest reply budget given to a local model; smaller models keep three quarters of their context for the conversation. */
const MAX_REPLY_TOKENS = 16_000

/** One local server program and the address it listens on by default. */
interface LocalServer {
  /** Route id the provider is stored under. */
  readonly route: string
  /** Product name. */
  readonly name: string
  readonly port: string
}

const LOCAL_SERVERS: readonly LocalServer[] = [
  { route: 'ollama', name: 'Ollama', port: '11434' },
  { route: 'lm-studio', name: 'LM Studio', port: '1234' },
]

const addressOf = (server: LocalServer): string => `http://127.0.0.1:${server.port}/v1`

/** A server that answered, with the models it can serve. */
interface FoundServer {
  readonly server: LocalServer
  readonly models: readonly LlmDiscoveredModel[]
}

/** Ports of this computer that a stored provider already uses. */
function configuredPorts(namespace: SettingsNamespaceView): ReadonlySet<string> {
  const providers = (namespace.value as { providers?: Readonly<Record<string, { baseURL?: unknown }>> }).providers ?? {}
  return new Set(Object.values(providers).flatMap(({ baseURL }) => {
    if (typeof baseURL !== 'string' || !URL.canParse(baseURL)) return []
    const { hostname, port } = new URL(baseURL)
    return ['127.0.0.1', 'localhost', '[::1]'].includes(hostname) ? [port] : []
  }))
}

/** The stored model entry for one listed model, with a reply budget that fits its context. */
function modelEntry(model: LlmDiscoveredModel): object {
  return {
    ...adopt(model),
    ...model.contextWindow === undefined
      ? {}
      : { maxTokens: Math.max(1, Math.min(MAX_REPLY_TOKENS, Math.floor(model.contextWindow / 4))) },
  }
}

/** Props of {@link LocalServers}. */
export interface LocalServersProps {
  /** Route ids already in the directory. */
  taken: readonly string[]
  /** The adapter namespace that stores the providers. */
  namespace: SettingsNamespaceView
  /** The Host operations the block looks servers up and saves through. */
  operations: ModelsOperations
  /** Section copy. */
  t: (key: keyof typeof en) => string
  /** Whether a provider can be added now. */
  disabled: boolean
  /** Refresh the page after a provider is stored; `model` is the first one it serves. */
  onAdded: (provider: string, model: string) => Promise<void>
}

/**
 * Render the servers found on this computer that no provider uses yet.
 * @param props - stored providers, Host operations, and copy.
 * @returns the block, or null when both servers are already providers and nothing was just added.
 */
export function LocalServers(props: LocalServersProps): ReactNode {
  const { taken, namespace, operations, t, disabled, onAdded } = props
  /** The servers that answered the last check; undefined while a check runs. */
  const [found, setFound] = useState<readonly FoundServer[] | undefined>(undefined)
  /** Advances to check again. */
  const [check, setCheck] = useState(0)
  const [adding, setAdding] = useState(false)
  const [added, setAdded] = useState<LocalServer | undefined>(undefined)
  const [failure, setFailure] = useState<string | undefined>(undefined)

  useEffect(() => {
    let current = true
    void Promise.all(LOCAL_SERVERS.map(async (server): Promise<FoundServer[]> => {
      const answer = await operations.discoverModels(PI_AI_ADAPTER_NS, {
        baseURL: addressOf(server), api: LOCAL_SERVER_PROTOCOL,
      })
      return answer.kind === 'found' ? [{ server, models: answer.models }] : []
    })).then((servers) => { if (current) setFound(servers.flat()) })
    return () => { current = false }
  }, [check, operations])

  const checkAgain = useCallback((): void => {
    setFound(undefined)
    setFailure(undefined)
    setCheck(count => count + 1)
  }, [])

  const add = async ({ server, models }: FoundServer, first: string): Promise<void> => {
    setAdding(true)
    setFailure(undefined)
    setAdded(undefined)
    try {
      const profile = {
        displayName: server.name,
        api: LOCAL_SERVER_PROTOCOL,
        baseURL: addressOf(server),
        // Neither server checks a key by default, but the protocol client refuses to send a request without one.
        headers: { Authorization: 'Bearer local' },
        models: models.map(modelEntry),
      }
      const written = await operations.writeSettings(
        PI_AI_ADAPTER_NS,
        [{ op: 'set', path: ['providers', server.route], value: profile as JsonValue }],
        namespace.revision,
      )
      if (written.kind !== 'written') {
        setFailure(written.kind === 'conflict' ? t('conflict') : written.message)
        return
      }
      // The entry stays disabled until the reload shows it as a provider.
      await onAdded(server.route, first)
      setAdded(server)
    } finally {
      setAdding(false)
    }
  }

  const ports = configuredPorts(namespace)
  const isOpen = (server: LocalServer): boolean =>
    !taken.includes(server.route) && !ports.has(server.port)
  const open = LOCAL_SERVERS.filter(isOpen)
  // A provider deleted since it was added is offered again instead.
  const saved = added === undefined || isOpen(added) ? undefined : added
  if (open.length === 0 && saved === undefined) return null
  const offered = (found ?? []).filter(({ server }) => isOpen(server))
    .map(entry => ({ ...entry, first: entry.models[0]?.id }))
  const named = (key: keyof typeof en, server: LocalServer): string => t(key).replace('{provider}', () => server.name)

  return (
    <section className={styles['localServers']} aria-label={t('localTitle')}>
      <div className={styles['rowHead']}>
        <span className={styles['rowName']}>{t('localTitle')}</span>
        {open.length > 0 && (
          <span className={styles['rowActions']}>
            <button
              type="button"
              className={styles['secondaryButton']}
              disabled={found === undefined || adding}
              onClick={checkAgain}
            >
              {t(found === undefined ? 'localChecking' : 'localCheck')}
            </button>
          </span>
        )}
      </div>
      {saved !== undefined && (
        <p className={styles['savedNotice']} role="status">
          {`${named('localAdded', saved)} ${named('localContext', saved)}`}
        </p>
      )}
      {found !== undefined && offered.length === 0 && saved === undefined
        ? <p className={styles['advancedHint']}>{t('localNone')}</p>
        : null}
      {offered.map(({ first, ...entry }) => (
        <div key={entry.server.route} className={styles['localServer']}>
          <div className={styles['localServerText']}>
            <span className={styles['rowName']}>{entry.server.name}</span>
            <p className={styles['advancedHint']}>
              {first === undefined
                ? t('localNoModels')
                : t('localModels').replace('{models}', () => entry.models.map(model => model.name ?? model.id).join(', '))}
            </p>
            {first !== undefined && <p className={styles['advancedHint']}>{named('localContext', entry.server)}</p>}
          </div>
          {first !== undefined && (
            <button
              type="button"
              className={styles['secondaryButton']}
              disabled={disabled || adding}
              onClick={() => { void add(entry, first) }}
            >
              {named('localAdd', entry.server)}
            </button>
          )}
        </div>
      ))}
      {failure === undefined ? null : <p role="alert" className={styles['error']}>{failure}</p>}
    </section>
  )
}
