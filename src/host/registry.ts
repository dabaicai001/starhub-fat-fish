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
  readonly outcome: SourceOutcome
}

interface InflightEntry {
  readonly controller: AbortController
  readonly promise: Promise<SourceOutcome>
}

/** Options of one snapshot read. */
export interface SnapshotOptions {
  /** Cancellation of this particular request. */
  readonly signal: AbortSignal
  /** How long a reading may be reused, in milliseconds. */
  readonly cacheMs: number
  /** Ignore cached readings and refetch every source. */
  readonly force?: boolean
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
    return () => {
      this.sources.delete(source.id)
      this.cache.delete(source.id)
      this.inflight.get(source.id)?.controller.abort()
      this.inflight.delete(source.id)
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
  }

  /**
   * Fan out to every source and fold the results into one snapshot.
   * @param options - request cancellation, cache lifetime, and force flag.
   * @returns balances and problems of all registered sources.
   */
  async snapshot(options: SnapshotOptions): Promise<BalancesSnapshot> {
    const now = Date.now()
    const outcomes = await Promise.all(this.list().map(source => this.read(source, options, now)))
    const balances: ProviderBalance[] = []
    const problems: BalanceProblem[] = []
    for (const outcome of outcomes) {
      if (outcome.ok) balances.push(outcome.balance)
      else problems.push(outcome.problem)
    }
    return { balances, problems, fetchedAt: now }
  }

  private async read(source: BalanceSource, options: SnapshotOptions, now: number): Promise<SourceOutcome> {
    const cached = this.cache.get(source.id)
    if (!options.force && cached !== undefined && now - cached.at < options.cacheMs) return cached.outcome

    const running = this.inflight.get(source.id)
    if (running !== undefined) return this.awaitRunning(running, options.signal)

    const controller = new AbortController()
    const promise = this.run(source, controller.signal).then((outcome) => {
      this.cache.set(source.id, { at: Date.now(), outcome })
      return outcome
    }).finally(() => {
      if (this.inflight.get(source.id)?.controller === controller) this.inflight.delete(source.id)
    })
    this.inflight.set(source.id, { controller, promise })
    return this.awaitRunning({ controller, promise }, options.signal)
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

  private async run(source: BalanceSource, signal: AbortSignal): Promise<SourceOutcome> {
    try {
      return await source.fetch(signal)
    } catch (error: unknown) {
      return {
        ok: false,
        problem: {
          sourceId: source.id,
          providerName: source.providerName,
          code: 'network',
          message: error instanceof Error ? error.message : String(error),
        },
      }
    }
  }
}
