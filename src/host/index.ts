/**
 * Host half: configuration, the provider source registry, and the RPC routes
 * the sidebar widget reads through.
 *
 * The browser half never sees an API key. It asks this Host over exact Fetch
 * routes on the shared `/api` channel, and this half fans out to the registered
 * sources. Keys are reused from DSH's own credential store whenever possible.
 *
 * @module @starhub/dsh-fat-fish
 */

import { createHash } from 'node:crypto'
import type { Context, Volatile } from '@deepseek-ai/cordis'
import schema from '@deepseek-ai/schemastery'
import { credentialRef } from '@deepseek-ai/dsh-credentials'
import type { CredentialProvider } from '@deepseek-ai/dsh-credentials'
import type {} from '@deepseek-ai/dsh-settings'
import { NAMESPACE, RPC_CHANNEL, RPC_PATH } from '../shared/protocol.ts'
import type { BalancesSnapshot, RpcResult, SourcesSnapshot } from '../shared/protocol.ts'
import { createDeepseekSource } from './deepseek.ts'
import { createMinimaxSource } from './minimax.ts'
import { createMoonshotSource } from './moonshot.ts'
import { createOpencodeGoSource } from './opencode-go.ts'
import { createOpenrouterSource } from './openrouter.ts'
import { BalanceRegistry } from './registry.ts'
import type { BalanceSource } from './registry.ts'

/**
 * The one Host-side member this plugin uses from `ctx.connection`.
 *
 * The package's root entry and its `/client` entry both merge a `connection`
 * property into the same Cordis Context; compiling both halves in one project
 * therefore cannot rely on the merged property being the Host face. The shape
 * below is exactly the documented `HostConnectionFetch` contract, which is the
 * transport-neutral registry the shared `/api` handler dispatches to.
 */
interface HostConnectionFace {
  fetch: {
    register(route: {
      path: string
      methods: readonly ('GET' | 'HEAD' | 'POST')[]
      requestBody: 'buffered' | 'streaming'
      fetch: (request: Request) => Promise<Response>
    }): () => Promise<void>
  }
}

/** Client-request envelope the browser's `rpc.call()` sends. */
interface ClientEnvelope {
  rpcId?: unknown
  payload?: unknown
}

/** Row configuration of the plugin. Volatile fields update in place and appear on the Settings form. */
export interface ConfigValues {
  /** OpenCode personal or service-account API key used for the usage endpoint. */
  apiKey: Volatile<string>
  /** OpenCode origin, kept configurable for proxies and self-hosted gateways. */
  baseUrl: Volatile<string>
  /** DeepSeek API key used for the wallet endpoint; empty falls back to the credential store. */
  deepseekApiKey: Volatile<string>
  /** DeepSeek origin, kept configurable for proxies and self-hosted gateways. */
  deepseekBaseUrl: Volatile<string>
  /** MiniMax API key; empty falls back to `MINIMAX_CN_API_KEY`. */
  minimaxApiKey: Volatile<string>
  /** Moonshot / Kimi API key; empty falls back to `MOONSHOT_API_KEY`. */
  moonshotApiKey: Volatile<string>
  /** OpenRouter API key; empty falls back to `OPENROUTER_API_KEY`. */
  openrouterApiKey: Volatile<string>
  /** How long a live reading may be reused before the panel refetches. */
  cacheSeconds: Volatile<number>
}

/** Configuration schema shown by the Settings page and validated on activation. */
export const Config = schema.object({
  apiKey: schema.string().default('').volatile().role('secret'),
  baseUrl: schema.string().default('https://opencode.ai').volatile(),
  deepseekApiKey: schema.string().default('').volatile().role('secret'),
  deepseekBaseUrl: schema.string().default('https://api.deepseek.com').volatile(),
  minimaxApiKey: schema.string().default('').volatile().role('secret'),
  moonshotApiKey: schema.string().default('').volatile().role('secret'),
  openrouterApiKey: schema.string().default('').volatile().role('secret'),
  cacheSeconds: schema.number().default(120).volatile(),
})

export const name = NAMESPACE

/** The settings service is required; the browser routes need a browser carrier. */
export const inject = ['settings']

/** Registry of the currently active plugin instance, for other Host plugins. */
let active: BalanceRegistry | undefined

/**
 * Add a provider source from another Host plugin.
 *
 * Import this from `@starhub/dsh-fat-fish` after the plugin is mounted:
 * ```ts
 * import { registerBalanceSource } from '@starhub/dsh-fat-fish'
 * const dispose = registerBalanceSource({ id: 'acme', ... })
 * ```
 * @param source - provider family to add.
 * @returns disposer removing the source.
 * @throws when the fat-fish plugin is not active in this profile.
 */
export function registerBalanceSource(source: BalanceSource): () => void {
  if (active === undefined) throw new Error('fat-fish: the plugin is not active in this profile')
  return active.register(source)
}

/** Every key this plugin may reuse from the DSH credential store, per source. */
interface SharedKeys {
  opencode: string
  deepseek: string
  minimax: string
  moonshot: string
  openrouter: string
}

/**
 * Mount the source registry, publish the Settings page, and answer the browser
 * half on the `/api` channel.
 * @param ctx - Host plugin context.
 * @param config - validated row configuration.
 */
export function apply(ctx: Context, config: ConfigValues): void {
  const registry = new BalanceRegistry()
  const cacheMs = (): number => {
    const seconds = Number(config.cacheSeconds.get())
    return Number.isFinite(seconds) ? Math.max(0, Math.round(seconds * 1000)) : 0
  }

  // Keys already configured for DSH's own model providers are reused, so the
  // user usually does not have to paste anything twice.
  //
  // The credential store is resolved lazily on every snapshot read: on a cold
  // start the plugin may activate before that service (and its YAML) is ready,
  // and nothing emits an event once it finally loads. Reading only at apply
  // time is exactly the "works after install, dead after restart" bug.
  const credentialsOf = (): CredentialProvider | undefined =>
    ctx.get('credentials') as CredentialProvider | undefined
  let sharedKeys: SharedKeys = { opencode: '', deepseek: '', minimax: '', moonshot: '', openrouter: '' }

  const readShared = async (name: string): Promise<string> => {
    const credentials = credentialsOf()
    if (credentials !== undefined) {
      try {
        const hit = await credentials.resolve(credentialRef(name))
        const value = typeof hit?.value === 'string' ? hit.value.trim() : ''
        if (value !== '') return value
      } catch {
        /* an unavailable store falls back to the process environment */
      }
    }
    return (process.env[name] ?? '').trim()
  }

  const readFirst = async (...names: readonly string[]): Promise<string> => {
    for (const name of names) {
      const value = await readShared(name)
      if (value !== '') return value
    }
    return ''
  }

  const refreshSharedKeys = async (): Promise<void> => {
    const [opencodeGo, opencode, deepseek, minimax, moonshot, openrouter] = await Promise.all([
      readFirst('OPENCODE_GO_API_KEY'),
      readFirst('OPENCODE_API_KEY'),
      readFirst('DEEPSEEK_API_KEY'),
      readFirst('MINIMAX_CN_API_KEY', 'MINIMAX_API_KEY'),
      readFirst('MOONSHOT_API_KEY', 'KIMI_CODING_KEY'),
      readFirst('OPENROUTER_API_KEY'),
    ])
    const next: SharedKeys = {
      opencode: opencodeGo !== '' ? opencodeGo : opencode,
      deepseek,
      minimax,
      moonshot,
      openrouter,
    }
    const changed = (Object.keys(next) as (keyof SharedKeys)[]).some(key => next[key] !== sharedKeys[key])
    sharedKeys = next
    // A key that arrived late invalidates readings cached while it was missing.
    if (changed) registry.invalidate()
  }

  // One shared refresh at a time, throttled so a polling widget does not hammer
  // the credential store; `force` bypasses the throttle after an explicit edit.
  let lastRefresh = 0
  let refreshing: Promise<void> | undefined
  const ensureSharedKeys = async (force: boolean): Promise<void> => {
    if (!force && Date.now() - lastRefresh < 2_000) return
    refreshing ??= refreshSharedKeys().finally(() => {
      refreshing = undefined
      lastRefresh = Date.now()
    })
    await refreshing
  }

  ctx.effect(() => {
    void ensureSharedKeys(true)
    return ctx.on('credentials/reference-updated', () => { void ensureSharedKeys(true) })
  }, 'fat-fish: shared credentials')

  /** Configured key wins; otherwise the shared credential; otherwise nothing. */
  const keyOf = (field: Volatile<string>, shared: () => string): string => {
    const configured = String(field.get()).trim()
    return configured !== '' ? configured : shared()
  }
  /** Which of those two supplied the key. */
  const sourceOf = (field: Volatile<string>, shared: () => string): 'config' | 'dsh' | 'none' => {
    if (String(field.get()).trim() !== '') return 'config'
    return shared() !== '' ? 'dsh' : 'none'
  }

  /**
   * Fingerprint of everything the registered sources read while fetching.
   * The balance registry keys its cache and in-flight requests by this value,
   * so a key or address edit can never reuse an outcome from the old inputs.
   */
  const sourceVersion = (): string => createHash('sha256').update(JSON.stringify([
    keyOf(config.apiKey, () => sharedKeys.opencode),
    String(config.baseUrl.get()),
    keyOf(config.deepseekApiKey, () => sharedKeys.deepseek),
    String(config.deepseekBaseUrl.get()),
    keyOf(config.minimaxApiKey, () => sharedKeys.minimax),
    keyOf(config.moonshotApiKey, () => sharedKeys.moonshot),
    keyOf(config.openrouterApiKey, () => sharedKeys.openrouter),
  ])).digest('hex')

  const sources: BalanceSource[] = [
    createOpencodeGoSource({
      apiKey: () => keyOf(config.apiKey, () => sharedKeys.opencode),
      baseUrl: () => String(config.baseUrl.get()),
      keySource: () => sourceOf(config.apiKey, () => sharedKeys.opencode),
    }),
    createDeepseekSource({
      apiKey: () => keyOf(config.deepseekApiKey, () => sharedKeys.deepseek),
      baseUrl: () => String(config.deepseekBaseUrl.get()),
      keySource: () => sourceOf(config.deepseekApiKey, () => sharedKeys.deepseek),
    }),
    createMinimaxSource({
      apiKey: () => keyOf(config.minimaxApiKey, () => sharedKeys.minimax),
      baseUrl: () => 'https://api.minimaxi.com',
      keySource: () => sourceOf(config.minimaxApiKey, () => sharedKeys.minimax),
    }),
    createMoonshotSource({
      apiKey: () => keyOf(config.moonshotApiKey, () => sharedKeys.moonshot),
      baseUrl: () => 'https://api.moonshot.cn',
      keySource: () => sourceOf(config.moonshotApiKey, () => sharedKeys.moonshot),
    }),
    createOpenrouterSource({
      apiKey: () => keyOf(config.openrouterApiKey, () => sharedKeys.openrouter),
      baseUrl: () => 'https://openrouter.ai',
      keySource: () => sourceOf(config.openrouterApiKey, () => sharedKeys.openrouter),
    }),
  ]

  active = registry
  ctx.effect(() => {
    const disposers = sources.map(source => registry.register(source))
    return () => {
      for (const dispose of disposers) dispose()
      registry.invalidate()
      if (active === registry) active = undefined
    }
  }, 'fat-fish: provider sources')

  // The plugin ships its own Settings page instead of an auto-generated form.
  ctx.effect(() => ctx.settings.configure({ auto: false }, ctx.fiber), 'fat-fish: settings page')

  const sourcesSnapshot = (): SourcesSnapshot => ({
    cacheSeconds: Number(config.cacheSeconds.get()) || 0,
    sources: registry.list().map(source => ({
      id: source.id,
      providerName: source.providerName,
      providers: [...source.providers],
      ready: source.ready(),
      keySource: source.keySource?.() ?? 'none',
    })),
  })

  // Exact Fetch routes on the shared `/api` channel: the browser's `rpc.call()`
  // posts the usual client-request envelope, and each response carries the
  // matching server-response envelope back.
  ctx.inject(['connection'], (connectionCtx) => {
    const connection = connectionCtx.get('connection') as unknown as HostConnectionFace
    const serve = (operation: 'sources' | 'balances') => async (request: Request): Promise<Response> => {
      let envelope: ClientEnvelope
      try {
        envelope = await request.json() as ClientEnvelope
      } catch {
        return new Response('body is not JSON', { status: 400 })
      }
      const rpcId = typeof envelope.rpcId === 'string' ? envelope.rpcId : 'invalid-request'
      const force = typeof envelope.payload === 'object' && envelope.payload !== null
        && (envelope.payload as { force?: unknown }).force === true
      const respond = (result: RpcResult<unknown>): Response =>
        Response.json({ type: 'server-response', rpcId, result })
      try {
        // Every read re-checks the shared keys, so a cold start that began
        // before the credential store was ready still recovers on first use.
        await ensureSharedKeys(force || operation === 'sources')
        if (operation === 'sources') return respond({ ok: true, value: sourcesSnapshot() } satisfies RpcResult<SourcesSnapshot>)
        const snapshot = await registry.snapshot({
          signal: request.signal,
          cacheMs: cacheMs(),
          force,
          version: sourceVersion(),
        })
        return respond({ ok: true, value: snapshot } satisfies RpcResult<BalancesSnapshot>)
      } catch (error: unknown) {
        if (request.signal.aborted) {
          return respond({ ok: false, error: { code: 'cancelled', message: 'fat-fish: the request was cancelled', details: {} } })
        }
        return respond({
          ok: false,
          error: { code: 'internal', message: error instanceof Error ? error.message : String(error), details: {} },
        })
      }
    }
    connectionCtx.effect(() => connection.fetch.register({
      path: `${RPC_CHANNEL}${RPC_PATH}/sources`,
      methods: ['POST'],
      requestBody: 'buffered',
      fetch: serve('sources'),
    }), 'fat-fish: sources route')
    connectionCtx.effect(() => connection.fetch.register({
      path: `${RPC_CHANNEL}${RPC_PATH}/balances`,
      methods: ['POST'],
      requestBody: 'buffered',
      fetch: serve('balances'),
    }), 'fat-fish: balances route')
  })
}
