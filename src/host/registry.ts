/**
 * Provider balance sources and their short-lived cache.
 *
 * A source owns one provider family: it knows how to answer "how much of my
 * quota is left" for the model providers it claims. The registry keeps the
 * Host RPC handler dumb — it only fans out, caches, and de-duplicates.
 *
 * @module @starhub/dsh-fat-fish/host/registry
 */

import type { BalancesSnapshot, BalanceProblem, ProviderBalance, SourceOutcome } from '../shared/protocol.ts'

/** One provider family the panel can render a reading for. */
export interface BalanceSource {
  /** Stable source id, also the character id the browser half matches. */
  readonly id: string
  /** Human-readable provider name, shown when no reading exists yet. */
  readonly providerName: string
  /** Model provider ids this source answers for, such as `opencode-go`. */
  readonly providers: readonly string[]
  /** Whether the source currently holds what it needs to answer, such as an API key. */
  ready(): boolean
  /** Where the key comes from, so the panel can explain why it already works. */
  keySource?(): 'config' | 'dsh' | 'none'
  /**
   * Read the provider's quota.
   * @param signal - cancellation for a superseded or disposed request.
   * @returns one reading or one problem, never a thrown error.
   */
  fetch(signal: AbortSignal): Promise<SourceOutcome>
}

interface CacheEntry {
  readonly at: number
  /** Inputs the cached outcome was produced from, such as the current API keys. */
  readonly version: string
  readonly outcome: SourceOutcome
}

interface InflightEntry {
  readonly controller: AbortController
  readonly promise: Promise<SourceOutcome>
  /** Inputs the in-flight fetch started from; a changed version must not join it. */
  readonly version: string
}

/** Default per-source fetch budget; a stuck upstream must not wedge every snapshot. */
const DEFAULT_TIMEOUT_MS = 15_000

/** Options of one snapshot read. */
export interface SnapshotOptions {
  /** Cancellation of this particular request. */
  readonly signal: AbortSignal
  /** How long a reading may be reused, in milliseconds. */
  readonly cacheMs: number
  /** Ignore cached readings and refetch every source. */
  readonly force?: boolean
  /**
   * Fingerprint of the inputs every source reads (API keys, base URLs, ...).
   * A cached or in-flight reading from another version is never reused.
   */
  readonly version?: string
  /** Maximum time one source fetch may take. Defaults to 15 seconds. */
  readonly timeoutMs?: number
}

/**
 * Registered sources plus their cache. All methods run on the Host; nothing
 * here is serialized to the browser directly.
 */
export class BalanceRegistry {
  private readonly sources = new Map<string, BalanceSource>()
  private readonly cache = new Map<string, CacheEntry>()
  private readonly inflight = new Map<string, InflightEntry>()

  /**
   * Add one source.
   * @param source - provider family to register.
   * @returns disposer removing the source and its cached reading.
   * @throws when the id is already registered, which is a composition error.
   */
  register(source: BalanceSource): () => void {
    if (this.sources.has(source.id)) throw new Error(`fat-fish: balance source "${source.id}" is already registered`)
    this.sources.set(source.id, source)
    let disposed = false
    return () => {
      if (disposed || this.sources.get(source.id) !== source) return
      disposed = true
      this.sources.delete(source.id)
      this.cache.delete(source.id)
      const running = this.inflight.get(source.id)
      if (running !== undefined) {
        this.inflight.delete(source.id)
        running.controller.abort()
      }
    }
  }

  /** Registered sources, in registration order. */
  list(): BalanceSource[] {
    return [...this.sources.values()]
  }

  /** Look up the source that answers for one model provider id. */
  sourceFor(provider: string): BalanceSource | undefined {
    return this.list().find(source => source.providers.includes(provider))
  }

  /** Drop every cached reading, for example after the configuration changed. */
  invalidate(): void {
    this.cache.clear()
    // Clearing the cache alone is not enough: a request that started with the
    // old key would otherwise satisfy the next (even forced) snapshot and cache
    // its old-key outcome again. Abandon those waiters; their result is ignored.
    const running = [...this.inflight.values()]
    this.inflight.clear()
    for (const entry of running) entry.controller.abort()
  }

  /**
   * Fan out to every source and fold the results into one snapshot.
   * @param options - request cancellation, cache lifetime, and force flag.
   * @returns balances and problems of all registered sources.
   */
  async snapshot(options: SnapshotOptions): Promise<BalancesSnapshot> {
    const now = Date.now()
    const version = options.version ?? ''
    const timeoutMs = Math.max(1, Math.floor(options.timeoutMs ?? DEFAULT_TIMEOUT_MS))
    const outcomes = await Promise.all(this.list().map(source => this.read(source, options, now, version, timeoutMs)))
    const balances: ProviderBalance[] = []
    const problems: BalanceProblem[] = []
    for (const outcome of outcomes) {
      if (outcome.ok) balances.push(outcome.balance)
      else problems.push(outcome.problem)
    }
    return { balances, problems, fetchedAt: now }
  }

  private async read(
    source: BalanceSource,
    options: SnapshotOptions,
    now: number,
    version: string,
    timeoutMs: number,
  ): Promise<SourceOutcome> {
    const cached = this.cache.get(source.id)
    if (!options.force && cached !== undefined && cached.version === version
      && now - cached.at < options.cacheMs) return cached.outcome

    const running = this.inflight.get(source.id)
    if (running !== undefined) {
      if (!options.force && running.version === version) return this.awaitRunning(running, options.signal)
      // A forced refresh, or a new key/version, must never inherit the old
      // request's answer. Abandon it and start a fresh fetch below.
      if (this.inflight.get(source.id) === running) this.inflight.delete(source.id)
      running.controller.abort()
    }

    const controller = new AbortController()
    let entry: InflightEntry
    const promise = this.run(source, controller.signal, timeoutMs).then((outcome) => {
      // Only the still-current run may publish. An abandoned, disposed or
      // replaced request must not repopulate a cache for a source id that may
      // already belong to a new registration.
      if (this.inflight.get(source.id) === entry && !controller.signal.aborted) {
        this.cache.set(source.id, { at: Date.now(), version, outcome })
      }
      return outcome
    }).finally(() => {
      if (this.inflight.get(source.id) === entry) this.inflight.delete(source.id)
    })
    entry = { controller, promise, version }
    this.inflight.set(source.id, entry)
    return this.awaitRunning(entry, options.signal)
  }

  /** Share one in-flight request, but let each caller cancel its own wait. */
  private awaitRunning(entry: InflightEntry, signal: AbortSignal): Promise<SourceOutcome> {
    if (signal.aborted) return Promise.reject(new Error('aborted'))
    return new Promise((resolve, reject) => {
      const abort = (): void => reject(new Error('aborted'))
      signal.addEventListener('abort', abort, { once: true })
      entry.promise.then((outcome) => {
        signal.removeEventListener('abort', abort)
        resolve(outcome)
      }, (error: unknown) => {
        signal.removeEventListener('abort', abort)
        reject(error)
      })
    })
  }

  private async run(source: BalanceSource, signal: AbortSignal, timeoutMs: number): Promise<SourceOutcome> {
    const timeout = AbortSignal.timeout(timeoutMs)
    const bounded = AbortSignal.any([signal, timeout])
    let finished: (() => void) | undefined
    const aborted = new Promise<SourceOutcome>((resolve) => {
      const settle = (): void => {
        resolve({
          ok: false,
          problem: {
            sourceId: source.id,
            providerName: source.providerName,
            code: 'network',
            message: timeout.aborted && !signal.aborted
              ? `The balance request timed out after ${Math.ceil(timeoutMs / 1000)} seconds.`
              : 'The balance request was cancelled.',
          },
        })
      }
      if (bounded.aborted) settle()
      else {
        bounded.addEventListener('abort', settle, { once: true })
        finished = () => bounded.removeEventListener('abort', settle)
      }
    })
    try {
      // Race a cooperatively aborted fetch and a source that never settles:
      // one stuck provider must not hold every other balance hostage.
      return await Promise.race([source.fetch(bounded), aborted])
    } catch (error: unknown) {
      if (timeout.aborted && !signal.aborted) {
        return {
          ok: false,
          problem: {
            sourceId: source.id,
            providerName: source.providerName,
            code: 'network',
            message: `The balance request timed out after ${Math.ceil(timeoutMs / 1000)} seconds.`,
          },
        }
      }
      return {
        ok: false,
        problem: {
          sourceId: source.id,
          providerName: source.providerName,
          code: 'network',
          message: error instanceof Error ? error.message : String(error),
        },
      }
    } finally {
      finished?.()
    }
  }
}
