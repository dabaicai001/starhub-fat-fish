/**
 * Local visual preview. Not part of the published bundle: `scripts/preview.mjs`
 * bundles this entry with fake state and screenshots it with a headless browser.
 */

import { createRoot } from 'react-dom/client'
import { FatFishPanel } from '../src/client/panel.tsx'
import type { LocaleFace } from '../src/client/panel.tsx'
import type { BalanceState, FatFishStore } from '../src/client/store.ts'
import type { ProviderBalance, SourcesSnapshot } from '../src/shared/protocol.ts'

const sources: SourcesSnapshot = {
  cacheSeconds: 120,
  sources: [{ id: 'opencode-go', providerName: 'OpenCode Go', providers: ['opencode-go', 'opencode'], ready: true }],
}

const locale: LocaleFace = {
  subscribe: () => () => {},
  getSnapshot: () => ({ active: 'zh-CN' }),
}

function reading(percentages: [number, number, number]): ProviderBalance {
  const now = Date.now()
  return {
    sourceId: 'opencode-go',
    providerName: 'OpenCode Go',
    meters: [
      { id: 'rolling', usedPercent: percentages[0], status: percentages[0] >= 100 ? 'limited' : 'ok', resetsAt: new Date(now + 3 * 3600_000).toISOString() },
      { id: 'weekly', usedPercent: percentages[1], status: percentages[1] >= 100 ? 'limited' : 'ok', resetsAt: new Date(now + 2 * 86_400_000).toISOString() },
      { id: 'monthly', usedPercent: percentages[2], status: percentages[2] >= 100 ? 'limited' : 'ok', resetsAt: new Date(now + 18 * 86_400_000).toISOString() },
    ],
    fetchedAt: now - 65_000,
  }
}

function storeOf(state: Partial<BalanceState>): FatFishStore {
  const snapshot: BalanceState = {
    phase: 'ready',
    balances: [],
    problems: [],
    fetchedAt: Date.now(),
    error: undefined,
    sources,
    route: { provider: 'opencode-go', model: 'kimi-k3' },
    ...state,
  }
  return {
    subscribe: () => () => {},
    getSnapshot: () => snapshot,
    configured: () => true,
    refresh: async () => {},
  } as unknown as FatFishStore
}

const healthy = storeOf({ balances: [reading([12, 41, 35])] })
const tight = storeOf({ balances: [reading([100, 92, 78])] })
const elsewhere = storeOf({ route: { provider: 'acme-cloud', model: 'acme-pro' } })

createRoot(document.getElementById('root')!).render(<div className="previewGrid">
  <div className="pane"><FatFishPanel store={healthy} form={undefined} locale={locale} /></div>
  <div className="pane"><FatFishPanel store={tight} form={undefined} locale={locale} /></div>
  <div className="pane"><FatFishPanel store={elsewhere} form={undefined} locale={locale} /></div>
</div>)
