/**
 * The sidebar widget: a whale-girl avatar with the current provider's balance,
 * expanding in place instead of opening a whole page.
 *
 * @module @starhub/dsh-fat-fish/client/widget
 */

import { useEffect, useState, useSyncExternalStore } from 'react'
import type { CSSProperties } from 'react'
import type { ConfigForm } from '@deepseek-ai/dsh-client-ui-settings/client'
import type { AmountMeter, BalanceMeter, PercentMeter, ProviderBalance } from '../shared/protocol.ts'
import { messages } from './locale.ts'
import type { Messages } from './locale.ts'
import { petRegistry } from './pets.tsx'
import type { PetCharacter } from './pets.tsx'
import type { BalanceState, FatFishStore } from './store.ts'
import portraitUrl from './assets/whale-girl.webp'
import style from './widget.module.css'

/** The configuration the inline form writes. */
export interface FatFishConfig {
  apiKey: string
  baseUrl: string
  deepseekApiKey: string
  deepseekBaseUrl: string
  minimaxApiKey: string
  moonshotApiKey: string
  openrouterApiKey: string
  cacheSeconds: number
}

/** The locale service face the widget subscribes to. */
export interface LocaleFace {
  subscribe(listener: () => void): () => void
  getSnapshot(): { active: string }
}

/** Props the sidebar passes plus the injected store and locale. */
export interface WidgetProps {
  wide: boolean
  store: FatFishStore
  locale: LocaleFace
  form: ConfigForm<FatFishConfig> | undefined
}

/** How urgent the tightest reading looks. */
type Tone = 'ok' | 'warn' | 'bad'

/** What the collapsed row shows as the headline figure. */
interface Summary {
  text: string
  tone: Tone
  /** Remaining share of the tightest percentage window, when the provider reports one. */
  percent: number | undefined
}

/** Active language tag, re-rendered when the user switches language. */
function useLanguage(locale: LocaleFace): string {
  // Both calls go through closures: the locale service methods are prototype
  // methods, and passing `locale.subscribe` bare would lose `this` and throw.
  return useSyncExternalStore(
    listener => locale.subscribe(listener),
    () => locale.getSnapshot().active,
  )
}

/** Human duration for a reset countdown. */
function formatDuration(ms: number, language: string): string {
  const zh = language.toLowerCase().startsWith('zh')
  const total = Math.max(0, Math.round(ms / 1000))
  const days = Math.floor(total / 86400)
  const hours = Math.floor((total % 86400) / 3600)
  const minutes = Math.floor((total % 3600) / 60)
  const seconds = total % 60
  if (days > 0) return zh ? `${days} 天 ${hours} 小时` : `${days}d ${hours}h`
  if (hours > 0) return zh ? (minutes === 0 ? `${hours} 小时` : `${hours} 小时 ${minutes} 分`) : (minutes === 0 ? `${hours}h` : `${hours}h ${minutes}m`)
  if (minutes > 0) return zh ? `${minutes} 分 ${seconds} 秒` : `${minutes}m ${seconds}s`
  return zh ? `${seconds} 秒` : `${seconds}s`
}

/** Money text for one amount meter. */
function money(meter: AmountMeter, language: string): string {
  try {
    return new Intl.NumberFormat(language, { style: 'currency', currency: meter.currency }).format(meter.remaining)
  } catch {
    return `${meter.remaining.toFixed(2)} ${meter.currency}`
  }
}

/** Whether a meter is a percentage window. */
function isPercent(meter: BalanceMeter): meter is PercentMeter {
  return meter.kind === 'percent'
}

/** Remaining share of one percentage window. */
function remainingOf(meter: PercentMeter): number {
  return Math.max(0, Math.min(100, 100 - meter.usedPercent))
}

/** Headline figure and urgency for a reading. */
function summarize(reading: ProviderBalance | undefined, language: string): Summary {
  if (reading === undefined) return { text: '—', tone: 'ok', percent: undefined }
  const percents = reading.meters.filter(isPercent)
  if (percents.length > 0) {
    const tightest = percents.reduce((worst, meter) => meter.usedPercent > worst.usedPercent ? meter : worst, percents[0] as PercentMeter)
    // The headline window is the one the source names (the short window a user
    // acts on); urgency still follows the tightest window so nothing hides.
    const primary = reading.primaryMeterId === undefined
      ? tightest
      : percents.find(meter => meter.id === reading.primaryMeterId) ?? tightest
    const percent = remainingOf(primary)
    const worst = remainingOf(tightest)
    return {
      text: `${Math.round(percent)}%`,
      tone: worst <= 0 ? 'bad' : worst <= 15 ? 'warn' : 'ok',
      percent,
    }
  }
  const amounts = reading.meters.filter((meter): meter is AmountMeter => meter.kind === 'amount')
  if (amounts.length === 0) return { text: '—', tone: 'ok', percent: undefined }
  const primary = amounts[0] as AmountMeter
  const kind = primary.status === 'limited' || primary.remaining <= 0 ? 'bad' : primary.remaining <= 5 ? 'warn' : 'ok'
  return { text: money(primary, language), tone: kind, percent: undefined }
}

/** Mood from the reading, shared by the avatar animation and the line of dialogue. */
function moodOf(reading: ProviderBalance | undefined, configured: boolean): keyof Messages['moods'] {
  if (!configured) return 'sleepy'
  if (reading === undefined) return 'idle'
  const percent = summarize(reading, 'en').percent
  if (percent !== undefined) {
    if (percent <= 0) return 'panic'
    if (percent <= 15) return 'worried'
    if (percent >= 55) return 'happy'
    return 'idle'
  }
  const amounts = reading.meters.filter((meter): meter is AmountMeter => meter.kind === 'amount')
  if (amounts.length > 0 && amounts[0] !== undefined) {
    if (amounts[0].status === 'limited' || amounts[0].remaining <= 0) return 'panic'
    if (amounts[0].remaining <= 5) return 'worried'
  }
  return 'happy'
}

/** The three thin bars under the name. */
function MiniBars({ reading, accent }: { reading: ProviderBalance | undefined; accent: string }): JSX.Element {
  const percents = (reading?.meters ?? []).filter(isPercent)
  return <span className={style.bars} aria-hidden="true">
    {percents.map((meter, index) => {
      const remaining = remainingOf(meter)
      return <span key={meter.id} className={style.track}>
        {remaining > 0 && <span className={style.fill}
          style={{ width: `${remaining}%`, background: accent, opacity: 1 - index * 0.18 }} />}
      </span>
    })}
  </span>
}

/** One window or wallet row inside the expanded body. */
function MeterRow({ meter, copy, now, language, accent }: {
  meter: BalanceMeter
  copy: Messages
  now: number
  language: string
  accent: string
}): JSX.Element {
  if (meter.kind === 'amount') {
    return <div className={style.row}>
      <span className={style.rowLabel}>{copy.meters.balance}</span>
      <span className={style.rowBar} />
      <span className={style.rowAmount}>{money(meter, language)}</span>
      <span className={style.rowReset}>
        {meter.status === 'limited' ? copy.status.limited : ''}
      </span>
    </div>
  }
  const remaining = remainingOf(meter)
  const reset = meter.resetsAt === undefined ? '' : formatDuration(Date.parse(meter.resetsAt) - now, language)
  return <div className={style.row}>
    <span className={style.rowLabel}>{copy.meters[meter.id] ?? meter.id}</span>
    <span className={style.rowBar}>
      <span className={style.rowFill} style={{ width: `${remaining}%`, background: accent }} />
    </span>
    <span className={style.rowPct}>{remaining}%</span>
    <span className={style.rowReset}>{reset === '' ? '' : `${reset}${copy.resetAfter}`}</span>
  </div>
}

/** Two-key form shown when nothing is configured yet. */
function KeyForm({ form, language }: {
  form: ConfigForm<FatFishConfig>
  language: string
}): JSX.Element {
  const copy = messages(language).settings
  const snapshot = useSyncExternalStore(listener => form.subscribe(listener), () => form.getSnapshot())
  const [apiKey, setApiKey] = useState('')
  const [deepseekApiKey, setDeepseekApiKey] = useState('')
  const [notice, setNotice] = useState('')
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  if (snapshot.status !== 'ready') {
    return <p className={style.notice} role="status">
      {snapshot.status === 'loading' ? copy.loading : copy.unavailable}
    </p>
  }
  const disabled = saving || !snapshot.writable

  async function save(): Promise<void> {
    if (snapshot.status !== 'ready') return
    setError('')
    setNotice('')
    const opencode = apiKey.trim()
    const deepseek = deepseekApiKey.trim()
    if (opencode === '' && deepseek === '') {
      setError(copy.apiKeyEmpty)
      return
    }
    setSaving(true)
    try {
      const ops = [
        ...opencode === '' ? [] : [{ op: 'set' as const, path: ['apiKey'], value: opencode }],
        ...deepseek === '' ? [] : [{ op: 'set' as const, path: ['deepseekApiKey'], value: deepseek }],
      ]
      const accepted = await form.mutate(ops, snapshot.revision)
      if (!accepted) {
        setError(copy.conflict)
        return
      }
      setApiKey('')
      setDeepseekApiKey('')
      setNotice(copy.saved)
    } catch {
      setError(copy.failed)
    } finally {
      setSaving(false)
    }
  }

  return <form className={style.form} onSubmit={event => {
    event.preventDefault()
    void save()
  }}>
    <p className={style.hint}>{copy.keyReuseHint}</p>
    <label className={style.field}>
      <span>{copy.apiKey}</span>
      <input type="password" autoComplete="off" spellCheck={false} value={apiKey} disabled={disabled}
        placeholder="sk-…" onChange={event => setApiKey(event.currentTarget.value)} />
    </label>
    <label className={style.field}>
      <span>{copy.deepseekApiKey}</span>
      <input type="password" autoComplete="off" spellCheck={false} value={deepseekApiKey} disabled={disabled}
        placeholder="sk-…" onChange={event => setDeepseekApiKey(event.currentTarget.value)} />
    </label>
    <div className={style.formActions}>
      <button type="submit" className={style.primary} disabled={disabled}>{copy.save}</button>
      <span role="status" className={style.notice}>{notice}</span>
    </div>
    {error !== '' && <span role="alert" className={style.error}>{error}</span>}
  </form>
}

/** The sidebar entry itself. */
export function SidebarWidget({ wide, store, locale, form }: WidgetProps): JSX.Element {
  const state: BalanceState = useSyncExternalStore(store.subscribe, store.getSnapshot)
  const language = useLanguage(locale)
  const copy = messages(language)
  const [open, setOpen] = useState(false)
  const [now, setNow] = useState(() => Date.now())

  useEffect(() => {
    void store.refresh()
    const refreshTimer = setInterval(() => { void store.refresh() }, 60_000)
    const tickTimer = setInterval(() => setNow(Date.now()), 1000)
    return () => {
      clearInterval(refreshTimer)
      clearInterval(tickTimer)
    }
  }, [store])

  const route = state.route
  const pet: PetCharacter = petRegistry.forProvider(route?.provider)
  const source = route === undefined
    ? undefined
    : state.sources?.sources.find(candidate => candidate.providers.includes(route.provider))
  const claimed = source !== undefined
  const reading = claimed ? state.balances.find(balance => balance.sourceId === source.id) : undefined
  const fallbackReading = state.balances[0]
  // A model with no source of its own still shows the nearest available reading,
  // labelled as such, so the widget never sits empty.
  const shown = reading ?? fallbackReading
  const showingFallback = reading === undefined && fallbackReading !== undefined
  const configured = store.configured()
  const summary = summarize(shown, language)
  const mood = moodOf(shown, configured && (claimed || showingFallback))
  const accent = summary.tone === 'bad' ? '#f2545b' : summary.tone === 'warn' ? '#f5a524' : pet.accent
  const providerName = shown?.providerName
    ?? source?.providerName
    ?? (route === undefined ? copy.noModel : route.provider)
  const line = !configured ? copy.widget.needKey
    : claimed ? copy.moods[mood]
      : shown !== undefined ? copy.widget.fallback(shown.providerName)
        : copy.widget.wrongModel
  // Only the visible source's real failures belong here: an unconfigured
  // provider is a normal state, and another provider's failure is not this row's.
  const problems = state.problems.filter(problem =>
    problem.code !== 'not-configured'
    && (shown === undefined || problem.sourceId === shown.sourceId))
  const variables = {
    '--fish-accent': accent,
    '--fish-accent-soft': pet.accentSoft,
  } as CSSProperties

  const face = pet.avatar === undefined
    ? <span className={style.svgFace}>{pet.render?.({ mood, size: wide ? 34 : 28 })}</span>
    : <img className={style.avatar} src={pet.avatar} alt="" data-mood={mood} />

  return <div className={style.wrap} data-open={open} data-wide={wide} style={variables}>
    <button type="button" className={wide ? style.trigger : `${style.trigger} ${style.rail}`}
      aria-expanded={open} aria-label={copy.title} title={copy.title}
      onClick={() => setOpen(value => !value)}>
      <span className={style.avatarBox} data-tone={summary.tone}>
        {face}
        {!wide && <span className={style.railDot} data-tone={summary.tone} />}
      </span>
      {wide && <>
        <span className={style.copy}>
          <span className={style.nameRow}>
            <span className={style.name}>{providerName}</span>
            <span className={style.value} data-tone={summary.tone}>{summary.text}</span>
          </span>
          <span className={style.line}>{line}</span>
          <MiniBars reading={shown} accent={accent} />
        </span>
        <span className={style.chevron} aria-hidden="true" />
      </>}
    </button>

    {open && <div className={style.body}>
      {!configured
        ? form === undefined
          ? <p className={style.notice}>{copy.settings.unavailable}</p>
          : <KeyForm form={form} language={language} />
        : shown === undefined
          ? <>
            <p className={style.bodyText}>{copy.widget.wrongModel}</p>
          </>
          : <>
            {showingFallback && <p className={style.note}>{copy.widget.fallback(shown.providerName)}</p>}
            <div className={style.meters}>
              {shown.meters.map(meter => <MeterRow key={meter.id} meter={meter} copy={copy} now={now}
                language={language} accent={accent} />)}
            </div>
            {shown.note !== undefined && <p className={style.note}>{shown.note}</p>}
            {source?.keySource === 'dsh' && <p className={style.note}>{copy.widget.keyFromDsh}</p>}
            <div className={style.actions}>
              <button type="button" className={style.ghost} disabled={state.phase === 'loading'}
                onClick={() => { void store.refresh(true) }}>
                {state.phase === 'loading' ? copy.refreshing : copy.refresh}
              </button>
              <span className={style.updated}>
                {state.fetchedAt === null ? '' : copy.updatedJustNow}
              </span>
            </div>
          </>}
      {state.error !== undefined && <p role="alert" className={style.error}>{state.error}</p>}
      {problems.map(problem => <p key={problem.sourceId} role="alert" className={style.error}>
        {copy.failed[problem.code] ?? problem.message}
      </p>)}
    </div>}
  </div>
}

/** Settings page body: the full form plus the character portrait. */
export function FatFishSettings({ form, locale }: {
  form: ConfigForm<FatFishConfig> | undefined
  locale: LocaleFace
}): JSX.Element {
  const language = useLanguage(locale)
  const copy = messages(language).settings
  const snapshot = form === undefined
    ? undefined
    : useSyncExternalStore(listener => form.subscribe(listener), () => form.getSnapshot())
  const saved = snapshot?.status === 'ready' ? snapshot.value : undefined
  const [apiKey, setApiKey] = useState('')
  const [deepseekApiKey, setDeepseekApiKey] = useState('')
  const [minimaxApiKey, setMinimaxApiKey] = useState('')
  const [moonshotApiKey, setMoonshotApiKey] = useState('')
  const [openrouterApiKey, setOpenrouterApiKey] = useState('')
  const [baseUrl, setBaseUrl] = useState('https://opencode.ai')
  const [deepseekBaseUrl, setDeepseekBaseUrl] = useState('https://api.deepseek.com')
  const [cacheSeconds, setCacheSeconds] = useState('120')
  const [notice, setNotice] = useState('')
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (saved === undefined) return
    setBaseUrl(saved.baseUrl)
    setDeepseekBaseUrl(saved.deepseekBaseUrl)
    setCacheSeconds(String(saved.cacheSeconds))
  }, [saved])

  async function save(): Promise<void> {
    if (form === undefined || snapshot?.status !== 'ready') return
    setError('')
    setNotice('')
    setSaving(true)
    try {
      const seconds = Math.min(3600, Math.max(15, Math.round(Number(cacheSeconds) || 120)))
      const opencode = apiKey.trim()
      const deepseek = deepseekApiKey.trim()
      const minimax = minimaxApiKey.trim()
      const moonshot = moonshotApiKey.trim()
      const openrouter = openrouterApiKey.trim()
      const ops = [
        ...opencode === '' ? [] : [{ op: 'set' as const, path: ['apiKey'], value: opencode }],
        ...deepseek === '' ? [] : [{ op: 'set' as const, path: ['deepseekApiKey'], value: deepseek }],
        ...minimax === '' ? [] : [{ op: 'set' as const, path: ['minimaxApiKey'], value: minimax }],
        ...moonshot === '' ? [] : [{ op: 'set' as const, path: ['moonshotApiKey'], value: moonshot }],
        ...openrouter === '' ? [] : [{ op: 'set' as const, path: ['openrouterApiKey'], value: openrouter }],
        { op: 'set' as const, path: ['baseUrl'], value: baseUrl.trim() === '' ? 'https://opencode.ai' : baseUrl.trim() },
        { op: 'set' as const, path: ['deepseekBaseUrl'], value: deepseekBaseUrl.trim() === '' ? 'https://api.deepseek.com' : deepseekBaseUrl.trim() },
        { op: 'set' as const, path: ['cacheSeconds'], value: seconds },
      ]
      const accepted = await form.mutate(ops, snapshot.revision)
      if (!accepted) {
        setError(copy.conflict)
        return
      }
      setApiKey('')
      setDeepseekApiKey('')
      setMinimaxApiKey('')
      setMoonshotApiKey('')
      setOpenrouterApiKey('')
      setNotice(copy.saved)
    } catch {
      setError(copy.failed)
    } finally {
      setSaving(false)
    }
  }

  const disabled = saving || snapshot?.writable !== true

  return <div className={style.settings}>
    <header className={style.settingsHead}>
      <img className={style.portrait} src={portraitUrl} alt="" />
      <div>
        <h2>{copy.title}</h2>
        <p>{copy.intro}</p>
      </div>
    </header>
    {form === undefined
      ? <p className={style.notice}>{copy.unavailable}</p>
      : <form className={style.form} onSubmit={event => {
        event.preventDefault()
        void save()
      }}>
        <label className={style.field}>
          <span>{copy.apiKey}</span>
          <input type="password" autoComplete="off" spellCheck={false} value={apiKey} disabled={disabled}
            placeholder={saved?.apiKey === '' || saved?.apiKey === undefined ? 'sk-…' : '•••••••• (已保存，留空保持不变)'}
            onChange={event => setApiKey(event.currentTarget.value)} />
          <small>{copy.apiKeyHint}</small>
        </label>
        <label className={style.field}>
          <span>{copy.baseUrl}</span>
          <input value={baseUrl} disabled={disabled} spellCheck={false}
            onChange={event => setBaseUrl(event.currentTarget.value)} />
          <small>{copy.baseUrlHint}</small>
        </label>
        <label className={style.field}>
          <span>{copy.deepseekApiKey}</span>
          <input type="password" autoComplete="off" spellCheck={false} value={deepseekApiKey} disabled={disabled}
            placeholder={saved?.deepseekApiKey === '' || saved?.deepseekApiKey === undefined ? 'sk-…' : '•••••••• (已保存，留空保持不变)'}
            onChange={event => setDeepseekApiKey(event.currentTarget.value)} />
          <small>{copy.deepseekApiKeyHint}</small>
        </label>
        <label className={style.field}>
          <span>{copy.deepseekBaseUrl}</span>
          <input value={deepseekBaseUrl} disabled={disabled} spellCheck={false}
            onChange={event => setDeepseekBaseUrl(event.currentTarget.value)} />
          <small>{copy.deepseekBaseUrlHint}</small>
        </label>
        <label className={style.field}>
          <span>{copy.minimaxApiKey}</span>
          <input type="password" autoComplete="off" spellCheck={false} value={minimaxApiKey} disabled={disabled}
            placeholder={saved?.minimaxApiKey === '' || saved?.minimaxApiKey === undefined ? 'sk-…' : '•••••••• (已保存，留空保持不变)'}
            onChange={event => setMinimaxApiKey(event.currentTarget.value)} />
          <small>{copy.minimaxApiKeyHint}</small>
        </label>
        <label className={style.field}>
          <span>{copy.moonshotApiKey}</span>
          <input type="password" autoComplete="off" spellCheck={false} value={moonshotApiKey} disabled={disabled}
            placeholder={saved?.moonshotApiKey === '' || saved?.moonshotApiKey === undefined ? 'sk-…' : '•••••••• (已保存，留空保持不变)'}
            onChange={event => setMoonshotApiKey(event.currentTarget.value)} />
          <small>{copy.moonshotApiKeyHint}</small>
        </label>
        <label className={style.field}>
          <span>{copy.openrouterApiKey}</span>
          <input type="password" autoComplete="off" spellCheck={false} value={openrouterApiKey} disabled={disabled}
            placeholder={saved?.openrouterApiKey === '' || saved?.openrouterApiKey === undefined ? 'sk-…' : '•••••••• (已保存，留空保持不变)'}
            onChange={event => setOpenrouterApiKey(event.currentTarget.value)} />
          <small>{copy.openrouterApiKeyHint}</small>
        </label>
        <label className={style.field}>
          <span>{copy.cacheSeconds}</span>
          <input inputMode="numeric" value={cacheSeconds} disabled={disabled}
            onChange={event => setCacheSeconds(event.currentTarget.value)} />
          <small>{copy.cacheSecondsHint}</small>
        </label>
        <div className={style.formActions}>
          <button type="submit" className={style.primary} disabled={disabled}>{copy.save}</button>
          <span role="status" className={style.notice}>{notice}</span>
          {error !== '' && <span role="alert" className={style.error}>{error}</span>}
        </div>
      </form>}
  </div>
}
