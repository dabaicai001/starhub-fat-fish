/**
 * Local visual preview. Not part of the published bundle: `scripts/preview.mjs`
 * bundles this entry with fake state and screenshots it with a headless browser.
 */

import { createRoot } from 'react-dom/client'
import type { ConfigForm } from '@deepseek-ai/dsh-client-ui-settings/client'
import { SidebarWidget } from '../src/client/widget.tsx'
import type { FatFishConfig, LocaleFace } from '../src/client/widget.tsx'
import type { BalanceState, FatFishStore } from '../src/client/store.ts'
import type { ProviderBalance, SourcesSnapshot } from '../src/shared/protocol.ts'

/**
 * A class instance, not an object literal: the real locale service exposes
 * `getSnapshot`/`subscribe` as prototype methods, so passing `locale.subscribe`
 * bare loses `this`. The preview reproduces that shape on purpose.
 */
class LocaleStub implements LocaleFace {
  private readonly active = 'zh-CN'

  getSnapshot(): { active: string } {
    return { active: this.active }
  }

  subscribe(): () => void {
    return () => {}
  }
}

const locale = new LocaleStub()

/** Stable snapshot: useSyncExternalStore compares by identity on every read. */
const formSnapshot = {
  status: 'ready',
  value: {
    apiKey: '',
    baseUrl: 'https://opencode.ai',
    deepseekApiKey: '',
    deepseekBaseUrl: 'https://api.deepseek.com',
    cacheSeconds: 120,
  },
  revision: 1,
  writable: true,
}

/** Stand-in for the Settings form: enough of the face for the inline key form. */
const fakeForm = {
  subscribe: () => () => {},
  getSnapshot: () => formSnapshot,
  mutate: async () => true,
} as unknown as ConfigForm<FatFishConfig>

const sources: SourcesSnapshot = {
  cacheSeconds: 120,
  sources: [
    { id: 'opencode-go', providerName: 'OpenCode Go', providers: ['opencode-go', 'opencode'], ready: true, keySource: 'dsh' },
    { id: 'deepseek', providerName: 'DeepSeek', providers: ['deepseek', 'deepseek-account'], ready: true, keySource: 'config' },
  ],
}

function goReading(percentages: [number, number, number]): ProviderBalance {
  const now = Date.now()
  return {
    sourceId: 'opencode-go',
    providerName: 'OpenCode Go',
    primaryMeterId: 'rolling',
    meters: [
      { kind: 'percent', id: 'rolling', usedPercent: percentages[0], status: percentages[0] >= 100 ? 'limited' : 'ok', resetsAt: new Date(now + 3 * 3600_000).toISOString() },
      { kind: 'percent', id: 'weekly', usedPercent: percentages[1], status: percentages[1] >= 100 ? 'limited' : 'ok', resetsAt: new Date(now + 2 * 86_400_000).toISOString() },
      { kind: 'percent', id: 'monthly', usedPercent: percentages[2], status: percentages[2] >= 100 ? 'limited' : 'ok', resetsAt: new Date(now + 18 * 86_400_000).toISOString() },
    ],
    fetchedAt: now - 40_000,
  }
}

function deepseekReading(amount: number): ProviderBalance {
  return {
    sourceId: 'deepseek',
    providerName: 'DeepSeek',
    meters: [{ kind: 'amount', id: 'CNY', remaining: amount, currency: 'CNY', status: amount <= 0 ? 'limited' : 'ok' }],
    fetchedAt: Date.now() - 40_000,
    note: 'granted 10.00 · topped up 100.00',
  }
}

function storeOf(state: Partial<BalanceState>, configured = true): FatFishStore {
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
    configured: () => configured,
    refresh: async () => {},
  } as unknown as FatFishStore
}

const scenes = [
  { label: 'Go 收起', store: storeOf({ balances: [goReading([10, 36, 20])] }), wide: true },
  { label: 'DeepSeek 收起', store: storeOf({ balances: [deepseekReading(110)], route: { provider: 'deepseek', model: 'deepseek-v4-pro' } }), wide: true },
  { label: 'Go 展开', store: storeOf({ balances: [goReading([10, 36, 20])] }), wide: true, open: true },
  { label: 'DeepSeek 展开', store: storeOf({ balances: [deepseekReading(110)], route: { provider: 'deepseek', model: 'deepseek-v4-pro' } }), wide: true, open: true },
  { label: 'Go 快用完', store: storeOf({ balances: [goReading([100, 92, 78])] }), wide: true },
  { label: 'DeepSeek 模型 · 回退显示 Go', store: storeOf({ balances: [goReading([10, 36, 20])], route: { provider: 'deepseek', model: 'deepseek-v4-pro' } }), wide: true, open: true },
  { label: 'Go 展开 · 另一家未配置', store: storeOf({
    balances: [goReading([41, 16, 8])],
    problems: [{ sourceId: 'deepseek', providerName: 'DeepSeek', code: 'not-configured', message: 'Add a DeepSeek API key in the plugin settings.' }],
  }), wide: true, open: true },
  { label: '未配置', store: storeOf({ balances: [] }, false), wide: true, open: true },
  { label: '窄栏', store: storeOf({ balances: [deepseekReading(110)], route: { provider: 'deepseek', model: 'deepseek-v4-pro' } }), wide: false },
]

createRoot(document.getElementById('root')!).render(<div className="previewGrid">
  {scenes.map(scene => <section className="pane" key={scene.label}>
    <h4>{scene.label}</h4>
    <div className="sidebar" data-preview-open={scene.open === true ? '' : undefined}>
      <div className="filler" />
      <div className={scene.wide ? 'foot wide' : 'foot rail'}>
        <SidebarWidget wide={scene.wide} store={scene.store} locale={locale} form={fakeForm} />
      </div>
    </div>
  </section>)}
</div>)
