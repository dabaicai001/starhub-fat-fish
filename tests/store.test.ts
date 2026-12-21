import assert from 'node:assert/strict'
import test from 'node:test'
import { FatFishStore } from '../src/client/store.ts'
import { BALANCES_ENDPOINT, SOURCES_ENDPOINT } from '../src/shared/protocol.ts'

interface Call {
  method: string
  payload: unknown
}

function storeFixture() {
  const calls: Call[] = []
  const connection = {
    rpc: {
      call: async (_channel: string, method: string, payload: unknown) => {
        calls.push({ method, payload })
        if (method === SOURCES_ENDPOINT) {
          return { ok: true as const, value: { sources: [], cacheSeconds: 120 } }
        }
        if (method === BALANCES_ENDPOINT) {
          return { ok: true as const, value: { balances: [], problems: [], fetchedAt: 1 } }
        }
        throw new Error(`unexpected RPC ${method}`)
      },
    },
  }
  const ctx = {
    get: (name: string) => name === 'connection' ? connection : undefined,
    sessions: {
      list: {
        subscribe: () => () => {},
        getSnapshot: () => ({ ids: [], byId: {} }),
      },
    },
  }
  const store = new FatFishStore(ctx as never)
  return { store, calls }
}

test('an accepted settings revision triggers an immediate forced refresh', async () => {
  const { store, calls } = storeFixture()
  let snapshot: { status: 'loading' | 'ready' | 'unavailable'; revision: number | undefined } = {
    status: 'loading',
    revision: undefined,
  }
  const listeners = new Set<() => void>()
  const form = {
    getSnapshot: () => snapshot,
    subscribe: (listener: () => void) => {
      listeners.add(listener)
      return () => { listeners.delete(listener) }
    },
  }
  const stop = store.watchForm(form)
  const notify = (): void => { for (const listener of [...listeners]) listener() }

  // The first ready snapshot only primes the watcher; it is not an edit.
  snapshot = { status: 'ready', revision: 1 }
  notify()
  await new Promise(resolve => setTimeout(resolve, 0))
  assert.equal(calls.length, 0)

  snapshot = { status: 'ready', revision: 2 }
  notify()
  await new Promise(resolve => setTimeout(resolve, 0))
  assert.deepEqual(calls.map(call => call.method), [SOURCES_ENDPOINT, BALANCES_ENDPOINT])
  assert.deepEqual(calls[1]?.payload, { force: true })

  // A status-only notification with the same revision is not an edit.
  notify()
  await new Promise(resolve => setTimeout(resolve, 0))
  assert.equal(calls.length, 2)

  stop()
  store.dispose()
})
