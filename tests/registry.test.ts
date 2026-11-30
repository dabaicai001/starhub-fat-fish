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
