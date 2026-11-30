/**
 * Host half: configuration, the provider source registry, and the RPC channel
 * the sidebar panel reads through.
 *
 * The browser half never sees the API key. It asks this Host over the generic
 * `connection` RPC channel, and this half fans out to the registered sources.
 *
 * @module @starhub/dsh-fat-fish
 */

import type { Context, Volatile } from '@deepseek-ai/cordis'
import schema from '@deepseek-ai/schemastery'
import { credentialRef } from '@deepseek-ai/dsh-credentials'
import type { CredentialProvider } from '@deepseek-ai/dsh-credentials'
import type {} from '@deepseek-ai/dsh-settings'
import { NAMESPACE, RPC_CHANNEL, RPC_PATH } from '../shared/protocol.ts'
import type { BalancesSnapshot, RpcResult, SourcesSnapshot } from '../shared/protocol.ts'
import { createDeepseekSource } from './deepseek.ts'
import { createOpencodeGoSource } from './opencode-go.ts'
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
  /** DeepSeek API key used for the wallet endpoint; empty falls back to `DEEPSEEK_API_KEY`. */
  deepseekApiKey: Volatile<string>
  /** DeepSeek origin, kept configurable for proxies and self-hosted gateways. */
  deepseekBaseUrl: Volatile<string>
  /** How long a live reading may be reused before the panel refetches. */
  cacheSeconds: Volatile<number>
}

/** Configuration schema shown by the Settings page and validated on activation. */
export const Config = schema.object({
  apiKey: schema.string().default('').volatile(),
  baseUrl: schema.string().default('https://opencode.ai').volatile(),
  deepseekApiKey: schema.string().default('').volatile(),
  deepseekBaseUrl: schema.string().default('https://api.deepseek.com').volatile(),
  cacheSeconds: schema.number().default(120).volatile(),
})

export const name = NAMESPACE

/** The settings service is required; the RPC channel is only available with a browser carrier. */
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

/**
 * Mount the source registry, publish the Settings page, and answer the browser
 * half on the RPC channel.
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
  const credentials = ctx.get('credentials') as CredentialProvider | undefined
  let sharedKeys: { deepseek: string; opencode: string } = { deepseek: '', opencode: '' }

  const readShared = async (name: string): Promise<string> => {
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

  const refreshSharedKeys = async (): Promise<void> => {
    const [deepseek, goKey, opencode] = await Promise.all([
      readShared('DEEPSEEK_API_KEY'),
      readShared('OPENCODE_GO_API_KEY'),
      readShared('OPENCODE_API_KEY'),
    ])
    sharedKeys = { deepseek, opencode: goKey !== '' ? goKey : opencode }
  }

  ctx.effect(() => {
    void refreshSharedKeys()
    return ctx.on('credentials/reference-updated', () => { void refreshSharedKeys() })
  }, 'fat-fish: shared credentials')

  const opencodeKey = (): string => String(config.apiKey.get()).trim() || sharedKeys.opencode
  const deepseekKey = (): string => String(config.deepseekApiKey.get()).trim() || sharedKeys.deepseek

  const disposeGo = registry.register(createOpencodeGoSource({
    apiKey: opencodeKey,
    baseUrl: () => String(config.baseUrl.get()),
  }))

  const disposeDeepseek = registry.register(createDeepseekSource({
    apiKey: deepseekKey,
    baseUrl: () => String(config.deepseekBaseUrl.get()),
  }))

  active = registry
  ctx.effect(() => () => {
    disposeGo()
    disposeDeepseek()
    registry.invalidate()
    if (active === registry) active = undefined
  }, 'fat-fish: provider sources')

  // The plugin ships its own Settings page instead of an auto-generated form.
  ctx.effect(() => ctx.settings.configure({ auto: false }, ctx.fiber), 'fat-fish: settings page')

  const keySourceOf = (sourceId: string): 'config' | 'dsh' | 'none' => {
    if (sourceId === 'opencode-go') {
      if (String(config.apiKey.get()).trim() !== '') return 'config'
      return sharedKeys.opencode !== '' ? 'dsh' : 'none'
    }
    if (sourceId === 'deepseek') {
      if (String(config.deepseekApiKey.get()).trim() !== '') return 'config'
      return sharedKeys.deepseek !== '' ? 'dsh' : 'none'
    }
    return 'none'
  }

  const sources = (): SourcesSnapshot => ({
    cacheSeconds: Number(config.cacheSeconds.get()) || 0,
    sources: registry.list().map(source => ({
      id: source.id,
      providerName: source.providerName,
      providers: [...source.providers],
      ready: source.ready(),
      keySource: keySourceOf(source.id),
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
      const respond = (result: RpcResult<unknown>): Response =>
        Response.json({ type: 'server-response', rpcId, result })
      try {
        if (operation === 'sources') return respond({ ok: true, value: sources() } satisfies RpcResult<SourcesSnapshot>)
        const force = typeof envelope.payload === 'object' && envelope.payload !== null
          && (envelope.payload as { force?: unknown }).force === true
        const snapshot = await registry.snapshot({ signal: request.signal, cacheMs: cacheMs(), force })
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
