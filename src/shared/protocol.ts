/**
 * Wire contract shared by the Host half and the browser half.
 *
 * The two halves run in different JavaScript realms and are bundled separately,
 * so this module must stay free of both Node and browser imports: only types and
 * plain data cross the RPC channel.
 *
 * @module @starhub/dsh-fat-fish/protocol
 */

/** Settings namespace and plugin row id; also the client module id. */
export const NAMESPACE = 'starhub-fat-fish'

/** Exact Fetch-route prefix under the shared `/api` channel. */
export const RPC_PATH = '/starhub-fat-fish'

/** Shared channel the browser half posts on (the only channel exact routes live under). */
export const RPC_CHANNEL = '/api'

/** Endpoint names as the browser's `rpc.call()` forms them. */
export const SOURCES_ENDPOINT = 'starhub-fat-fish/sources'
export const BALANCES_ENDPOINT = 'starhub-fat-fish/balances'

/** One quota window or wallet reported by a provider. */
export interface BalanceMeterBase {
  /** Provider-owned id, such as `rolling` or `CNY`. */
  id: string
  /** `ok` while the window still has allowance, `limited` once it is used up. */
  status: 'ok' | 'limited'
  /** ISO 8601 instant at which the window resets, when the provider reports one. */
  resetsAt?: string
}

/** A percentage window, like OpenCode Go's rolling, weekly, and monthly limits. */
export interface PercentMeter extends BalanceMeterBase {
  kind: 'percent'
  /** Share of the window already consumed, `0`–`100`. */
  usedPercent: number
}

/** A money balance, like DeepSeek's prepaid wallet. */
export interface AmountMeter extends BalanceMeterBase {
  kind: 'amount'
  /** Money left in `currency`. */
  remaining: number
  /** ISO 4217 code, such as `CNY` or `USD`. */
  currency: string
  /** Optional budget the balance is measured against, when a provider publishes one. */
  total?: number
}

/** One reading a provider reports. */
export type BalanceMeter = PercentMeter | AmountMeter

/** A successful reading for one provider source. */
export interface ProviderBalance {
  /** Source id that produced the reading, such as `opencode-go`. */
  sourceId: string
  /** Human-readable provider name shown next to the character. */
  providerName: string
  /** Plan name when the provider reports one, such as `Go Plus`. */
  plan?: string
  /** One entry per quota window, in display order. */
  meters: BalanceMeter[]
  /**
   * Window whose share is the headline figure. When absent the tightest window
   * is used. A short window (five hours) is the one a user acts on, so sources
   * name it here instead of letting a long window win by being tighter.
   */
  primaryMeterId?: string
  /** Epoch milliseconds of the reading. */
  fetchedAt: number
  /** Optional provider note rendered under the meters. */
  note?: string
}

/** Failure codes a source may report; the panel localizes each of them. */
export type BalanceProblemCode =
  | 'not-configured'
  | 'unauthorized'
  | 'forbidden'
  | 'network'
  | 'invalid-response'
  | 'unsupported'

/** A failed reading for one provider source. */
export interface BalanceProblem {
  sourceId: string
  providerName: string
  code: BalanceProblemCode
  message: string
}

/** Result of one source fetch, kept flat so it can cross the RPC channel as JSON. */
export type SourceOutcome =
  | { ok: true; balance: ProviderBalance }
  | { ok: false; problem: BalanceProblem }

/** One meter or problem reading for every registered source. */
export interface BalancesSnapshot {
  balances: ProviderBalance[]
  problems: BalanceProblem[]
  /** Epoch milliseconds of the snapshot. */
  fetchedAt: number
}

/** Source metadata listed without fetching anything. */
export interface SourceSummary {
  id: string
  providerName: string
  /** Model provider ids this source answers for, such as `opencode-go`. */
  providers: string[]
  /** Whether the source reports that it has everything it needs to answer. */
  ready: boolean
  /** Where the key came from: this plugin's settings, the DSH credential store, or nowhere. */
  keySource?: 'config' | 'dsh' | 'none'
}

/** Static view of what the plugin can currently show. */
export interface SourcesSnapshot {
  sources: SourceSummary[]
  /** Cache lifetime in seconds applied to live readings. */
  cacheSeconds: number
}

/** JSON-safe success/failure envelope of one RPC call. */
export type RpcResult<T> =
  | { ok: true; value: T }
  | { ok: false; error: { code: string; message: string; details?: Record<string, unknown> } }
