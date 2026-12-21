/**
 * Panel state: the active session's model route, the readings fetched from the
 * Host, and the small amount of lifecycle wiring between them.
 *
 * @module @starhub/dsh-fat-fish/client/store
 */

import type { Context } from '@deepseek-ai/cordis'
import type {} from '@deepseek-ai/dsh-api-session-controller/client'
import type { ConnectionHandle } from '@deepseek-ai/dsh-client-connection/client'
// Type-only: declares the `mainView` session reference source the current-session read relies on.
import type {} from '@deepseek-ai/dsh-client-ui-session/client'
import { BALANCES_ENDPOINT, NAMESPACE, RPC_CHANNEL, SOURCES_ENDPOINT } from '../shared/protocol.ts'
import type { BalanceProblem, BalancesSnapshot, ProviderBalance, SourcesSnapshot } from '../shared/protocol.ts'

/** Provider and model the current session will use for its next step. */
export interface ModelRoute {
  provider: string
  model: string
}

/** Snapshot the panel renders from. */
export interface BalanceState {
  phase: 'idle' | 'loading' | 'ready' | 'error'
  balances: ProviderBalance[]
  problems: BalanceProblem[]
  fetchedAt: number | null
  error: string | undefined
  sources: SourcesSnapshot | undefined
  route: ModelRoute | undefined
}

/** Minimal slice of a settings ConfigForm the store follows for live key edits. */
export interface WatchableForm {
  getSnapshot(): { status: 'loading' | 'ready' | 'unavailable'; revision: number | undefined }
  subscribe(listener: () => void): () => void
}

const INITIAL: BalanceState = {
  phase: 'idle',
  balances: [],
  problems: [],
  fetchedAt: null,
  error: undefined,
  sources: undefined,
  route: undefined,
}

/** Structural read of the model-selection projection; the Host owns its shape. */
interface SelectionLike {
  provider?: unknown
  model?: unknown
}

/** Read `next`/`lastUsed` out of the projection value without trusting it. */
function routeOf(value: unknown): ModelRoute | undefined {
  if (typeof value !== 'object' || value === null) return undefined
  const projection = value as { next?: SelectionLike | null; lastUsed?: SelectionLike | null }
  const candidate = projection.next ?? projection.lastUsed
  if (candidate === undefined || candidate === null) return undefined
  if (typeof candidate.provider !== 'string' || typeof candidate.model !== 'string') return undefined
  if (candidate.provider === '' || candidate.model === '') return undefined
  return { provider: candidate.provider, model: candidate.model }
}

/** Narrow an RPC value into a snapshot, rejecting shapes from a newer Host. */
function asBalances(value: unknown): BalancesSnapshot | undefined {
  if (typeof value !== 'object' || value === null) return undefined
  const record = value as { balances?: unknown; problems?: unknown; fetchedAt?: unknown }
  if (!Array.isArray(record.balances) || !Array.isArray(record.problems)) return undefined
  return {
    balances: record.balances as ProviderBalance[],
    problems: record.problems as BalanceProblem[],
    fetchedAt: typeof record.fetchedAt === 'number' ? record.fetchedAt : Date.now(),
  }
}

/** Narrow an RPC value into the source summary. */
function asSources(value: unknown): SourcesSnapshot | undefined {
  if (typeof value !== 'object' || value === null) return undefined
  const record = value as { sources?: unknown; cacheSeconds?: unknown }
  if (!Array.isArray(record.sources)) return undefined
  return {
    sources: record.sources as SourcesSnapshot['sources'],
    cacheSeconds: typeof record.cacheSeconds === 'number' ? record.cacheSeconds : 120,
  }
}

/**
 * Observable panel store. One instance is created per plugin activation and
 * shared by the sidebar entry, the main panel, and the settings page.
 */
export class FatFishStore {
  private readonly ctx: Context
  private readonly connection: ConnectionHandle | undefined
  private readonly listeners = new Set<() => void>()
  private state: BalanceState = INITIAL
  private listOff: (() => void) | undefined
  private projectionOff: (() => void) | undefined
  private formOff: (() => void) | undefined
  private sessionId: unknown
  private binding: unknown
  private request: AbortController | undefined
  private disposed = false

  /**
   * @param ctx - client context providing `sessions` and `connection`.
   */
  constructor(ctx: Context) {
    this.ctx = ctx
    this.connection = ctx.get('connection') as ConnectionHandle | undefined
    this.listOff = ctx.sessions.list.subscribe(() => { this.syncRoute() })
    this.syncRoute()
  }

  /** Render-facing snapshot; a new object only when something changed. */
  getSnapshot = (): BalanceState => this.state

  /**
   * Subscribe to snapshot changes.
   * @param listener - callback invoked after every state change.
   * @returns unsubscriber.
   */
  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener)
    return () => { this.listeners.delete(listener) }
  }

  /** Whether any registered source is ready to answer (for example, has a key). */
  configured(): boolean {
    return this.state.sources?.sources.some(source => source.ready) ?? false
  }

  /** Release every subscription and in-flight request. */
  dispose(): void {
    this.disposed = true
    this.listOff?.()
    this.projectionOff?.()
    this.formOff?.()
    this.formOff = undefined
    this.request?.abort()
    this.listeners.clear()
  }

  /**
   * Refetch immediately when the accepted settings revision changes, including
   * an API-key edit from either the widget form or the Settings page. The Host
   * also tags its cache by the key inputs, so this is responsiveness, not the
   * correctness boundary.
   * @param form - the plugin's shared settings ConfigForm.
   * @returns disposer that stops following the form.
   */
  watchForm(form: WatchableForm): () => void {
    let primed = form.getSnapshot().status === 'ready'
    let revision = primed ? form.getSnapshot().revision : undefined
    const off = form.subscribe(() => {
      const snapshot = form.getSnapshot()
      if (snapshot.status !== 'ready') return
      if (!primed) {
        primed = true
        revision = snapshot.revision
        return
      }
      if (snapshot.revision === revision) return
      revision = snapshot.revision
      void this.refresh(true)
    })
    this.formOff = off
    return () => {
      off()
      if (this.formOff === off) this.formOff = undefined
    }
  }

  /**
   * Fetch the source list and the readings. Concurrent calls cancel the older one.
   * @param force - bypass the Host cache.
   */
  async refresh(force = false): Promise<void> {
    if (this.disposed) return
    if (this.connection === undefined) {
      this.update({ phase: 'error', error: `${NAMESPACE}: no active connection to the Host` })
      return
    }
    const connection = this.connection
    this.request?.abort()
    const controller = new AbortController()
    this.request = controller
    this.update({ phase: this.state.phase === 'idle' ? 'loading' : this.state.phase, error: undefined })
    try {
      const sourcesResult = await connection.rpc.call(RPC_CHANNEL, SOURCES_ENDPOINT, {}, controller.signal)
      if (controller.signal.aborted || this.disposed) return
      if (!sourcesResult.ok) {
        this.update({ phase: 'error', error: sourcesResult.error.message })
        return
      }
      const sources = asSources(sourcesResult.value)
      if (sources !== undefined) this.update({ sources })

      const balancesResult = await connection.rpc.call(RPC_CHANNEL, BALANCES_ENDPOINT, { force }, controller.signal)
      if (controller.signal.aborted || this.disposed) return
      if (!balancesResult.ok) {
        this.update({ phase: 'error', error: balancesResult.error.message })
        return
      }
      const snapshot = asBalances(balancesResult.value)
      if (snapshot === undefined) {
        this.update({ phase: 'error', error: `${NAMESPACE}: unreadable balance payload` })
        return
      }
      this.update({
        phase: 'ready',
        balances: snapshot.balances,
        problems: snapshot.problems,
        fetchedAt: snapshot.fetchedAt,
        error: undefined,
      })
    } catch (error: unknown) {
      if (controller.signal.aborted || this.disposed) return
      this.update({ phase: 'error', error: error instanceof Error ? error.message : String(error) })
    }
  }

  private update(patch: Partial<BalanceState>): void {
    this.state = { ...this.state, ...patch }
    for (const listener of this.listeners) listener()
  }

  /** Follow the session retained by the main view and its selection projection. */
  private syncRoute(): void {
    if (this.disposed) return
    const list = this.ctx.sessions.list.getSnapshot()
    const id = list.ids.find(candidate => (list.byId[candidate]?.retainedBy.mainView ?? 0) > 0)
    if (id !== this.sessionId) {
      this.sessionId = id
      this.binding = undefined
      this.projectionOff?.()
      this.projectionOff = undefined
      if (id !== undefined) this.bindProjection(id)
    } else if (id !== undefined && this.binding !== this.ctx.sessions.binding(id)) {
      // A new generation of the same session replaced the binding.
      this.binding = undefined
      this.projectionOff?.()
      this.projectionOff = undefined
      this.bindProjection(id)
    }
  }

  private bindProjection(id: string): void {
    const binding = this.ctx.sessions.binding(id as never)
    if (binding === undefined) {
      if (this.state.route !== undefined) this.update({ route: undefined })
      return
    }
    this.binding = binding
    const projected = binding.session.projections.faceOf('modelSelection')
    const sync = (): void => {
      const next = routeOf(projected.getSnapshot())
      const previous = this.state.route
      if (previous?.provider === next?.provider && previous?.model === next?.model) return
      this.update({ route: next })
    }
    this.projectionOff = projected.subscribe(sync)
    sync()
  }
}
