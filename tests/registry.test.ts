import assert from 'node:assert/strict'
import test from 'node:test'
import { BalanceRegistry } from '../src/host/registry.ts'
import type { BalanceSource, SnapshotOptions } from '../src/host/registry.ts'
import type { SourceOutcome } from '../src/shared/protocol.ts'

function source(id: string, outcome: SourceOutcome, providers = [id]): BalanceSource & { calls: number } {
  const created = {
    id,
    providerName: id,
    providers,
    calls: 0,
    ready: () => true,
    async fetch(): Promise<SourceOutcome> {
      created.calls += 1
      return outcome
    },
  }
  return created
}

const success: SourceOutcome = {
  ok: true,
  balance: { sourceId: 'a', providerName: 'a', meters: [{ kind: 'percent', id: 'monthly', usedPercent: 10, status: 'ok' }], fetchedAt: 1 },
}

function options(cacheMs: number, force = false): SnapshotOptions {
  return { signal: new AbortController().signal, cacheMs, ...force ? { force } : {} }
}

test('folds source readings and problems into one snapshot', async () => {
  const registry = new BalanceRegistry()
  registry.register(source('a', success))
  registry.register(source('b', { ok: false, problem: { sourceId: 'b', providerName: 'b', code: 'network', message: 'down' } }))
  const snapshot = await registry.snapshot(options(60_000))
  assert.equal(snapshot.balances.length, 1)
  assert.equal(snapshot.problems.length, 1)
  assert.equal(snapshot.problems[0]?.code, 'network')
})

test('reuses a cached reading until the cache lifetime passes', async () => {
  const registry = new BalanceRegistry()
  const a = source('a', success)
  registry.register(a)
  await registry.snapshot(options(60_000))
  await registry.snapshot(options(60_000))
  assert.equal(a.calls, 1)
  await registry.snapshot(options(0))
  assert.equal(a.calls, 2)
  await registry.snapshot(options(60_000, true))
  assert.equal(a.calls, 3)
})

test('de-duplicates concurrent reads of the same source', async () => {
  const registry = new BalanceRegistry()
  const a = source('a', success)
  registry.register(a)
  await Promise.all([registry.snapshot(options(60_000)), registry.snapshot(options(60_000))])
  assert.equal(a.calls, 1)
})

test('a source throwing is reported as a network problem', async () => {
  const registry = new BalanceRegistry()
  registry.register({
    id: 'boom',
    providerName: 'boom',
    providers: ['boom'],
    ready: () => true,
    fetch: async () => { throw new Error('socket closed') },
  })
  const snapshot = await registry.snapshot(options(0))
  assert.equal(snapshot.problems[0]?.code, 'network')
  assert.match(snapshot.problems[0]?.message ?? '', /socket closed/u)
})

test('answering by model provider and disposing a source', async () => {
  const registry = new BalanceRegistry()
  const dispose = registry.register(source('go', success, ['opencode-go', 'opencode']))
  assert.equal(registry.sourceFor('opencode-go')?.id, 'go')
  assert.equal(registry.sourceFor('acme'), undefined)
  dispose()
  assert.equal(registry.sourceFor('opencode-go'), undefined)
  assert.deepEqual(registry.list(), [])
})

test('registering the same id twice is a composition error', () => {
  const registry = new BalanceRegistry()
  registry.register(source('a', success))
  assert.throws(() => registry.register(source('a', success)), /already registered/u)
})

test('a changed input version never reuses a cached or in-flight reading', async () => {
  const registry = new BalanceRegistry()
  const gates: Array<() => void> = []
  const calls: string[] = []
  let current = 'key-old'
  registry.register({
    id: 'a',
    providerName: 'a',
    providers: ['a'],
    ready: () => true,
    async fetch(): Promise<SourceOutcome> {
      const seen = current
      calls.push(seen)
      await new Promise<void>(resolve => { gates.push(resolve) })
      return {
        ok: true,
        balance: { ...success.balance, note: seen } as Extract<SourceOutcome, { ok: true }>['balance'],
      }
    },
  })

  const first = registry.snapshot({ signal: new AbortController().signal, cacheMs: 60_000, version: 'key-old' })
  current = 'key-new'
  const second = registry.snapshot({ signal: new AbortController().signal, cacheMs: 60_000, version: 'key-new' })
  assert.deepEqual(calls, ['key-old', 'key-new'])

  gates[1]?.()
  const fresh = await second
  assert.equal(fresh.balances[0]?.note, 'key-new')
  // The abandoned old-key fetch may settle later; it must not replace the new reading.
  gates[0]?.()
  const stale = await first
  assert.equal(stale.problems[0]?.code, 'network')

  const cached = await registry.snapshot({ signal: new AbortController().signal, cacheMs: 60_000, version: 'key-new' })
  assert.equal(cached.balances[0]?.note, 'key-new')
  assert.deepEqual(calls, ['key-old', 'key-new'])
})

test('force starts a fresh read instead of joining an in-flight request', async () => {
  const registry = new BalanceRegistry()
  const gates: Array<() => void> = []
  let calls = 0
  registry.register({
    id: 'a',
    providerName: 'a',
    providers: ['a'],
    ready: () => true,
    async fetch(): Promise<SourceOutcome> {
      const call = ++calls
      await new Promise<void>(resolve => { gates.push(resolve) })
      return {
        ok: true,
        balance: { ...success.balance, note: `call-${String(call)}` } as Extract<SourceOutcome, { ok: true }>['balance'],
      }
    },
  })

  const normal = registry.snapshot({ signal: new AbortController().signal, cacheMs: 60_000 })
  const forced = registry.snapshot({ signal: new AbortController().signal, cacheMs: 60_000, force: true })
  assert.equal(calls, 2)
  gates[1]?.()
  assert.equal((await forced).balances[0]?.note, 'call-2')
  gates[0]?.()
  await normal
  const cached = await registry.snapshot({ signal: new AbortController().signal, cacheMs: 60_000 })
  assert.equal(cached.balances[0]?.note, 'call-2')
  assert.equal(calls, 2)
})

test('a stuck source times out and does not wedge the snapshot', async () => {
  const registry = new BalanceRegistry()
  registry.register({
    id: 'stuck',
    providerName: 'stuck',
    providers: ['stuck'],
    ready: () => true,
    // Deliberately ignores its signal: the registry still has to settle.
    fetch: () => new Promise<SourceOutcome>(() => {}),
  })
  const started = Date.now()
  const snapshot = await registry.snapshot({
    signal: new AbortController().signal,
    cacheMs: 60_000,
    timeoutMs: 20,
  })
  assert.equal(snapshot.problems[0]?.code, 'network')
  assert.match(snapshot.problems[0]?.message ?? '', /timed out/u)
  assert.ok(Date.now() - started < 1_000)
})

test('a disposed source cannot repopulate the cache for its successor', async () => {
  const registry = new BalanceRegistry()
  const dispose = registry.register(source('a', success))
  const pending = registry.snapshot({ signal: new AbortController().signal, cacheMs: 60_000 })
  // The source already returned success; dispose before the registry's .then runs.
  dispose()
  await pending

  const successor = source('a', success)
  registry.register(successor)
  const snapshot = await registry.snapshot({ signal: new AbortController().signal, cacheMs: 60_000 })
  assert.equal(successor.calls, 1)
  assert.equal(snapshot.balances.length, 1)
})
