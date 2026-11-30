/**
 * The main panel: one companion, three quota windows, and the small amount of
 * guidance needed when there is nothing to read yet.
 *
 * @module @starhub/dsh-fat-fish/client/panel
 */

import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import type { CSSProperties } from 'react'
import type { ConfigForm } from '@deepseek-ai/dsh-client-ui-settings/client'
import type { BalanceMeter, ProviderBalance } from '../shared/protocol.ts'
import type { PetMood } from './character.tsx'
import { messages } from './locale.ts'
import type { Messages } from './locale.ts'
import { petRegistry } from './pets.tsx'
import type { BalanceState, FatFishStore } from './store.ts'
import style from './panel.module.css'

/** The configuration the panel's inline form writes. */
export interface FatFishConfig {
  apiKey: string
  baseUrl: string
  cacheSeconds: number
}

/** The locale service face the panel subscribes to, so copy follows the app language. */
export interface LocaleFace {
  subscribe(listener: () => void): () => void
  getSnapshot(): { active: string }
}

/** Props injected by the plugin activation. */
export interface PanelProps {
  store: FatFishStore
  form: ConfigForm<FatFishConfig> | undefined
  locale: LocaleFace
}

/** Active language tag, re-rendered when the user switches language. */
function useLanguage(locale: LocaleFace): string {
  return useSyncExternalStore(locale.subscribe, () => locale.getSnapshot().active)
}

/** Re-render on a fixed cadence so countdowns stay honest. */
function useNow(intervalMs: number): number {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), intervalMs)
    return () => clearInterval(timer)
  }, [intervalMs])
  return now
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

/** Mood from the worst window of the visible reading. */
function moodFor(reading: ProviderBalance | undefined): PetMood {
  if (reading === undefined) return 'idle'
  const used = reading.meters.reduce((worst, meter) => Math.max(worst, meter.usedPercent), 0)
  if (used >= 100) return 'panic'
  if (used >= 85) return 'worried'
  if (used <= 45) return 'happy'
  return 'idle'
}

/** Relative "updated …" caption. */
function updatedText(state: BalanceState, copy: Messages, now: number): string {
  if (state.fetchedAt === null) return ''
  const minutes = Math.floor((now - state.fetchedAt) / 60_000)
  if (minutes < 1) return copy.updatedJustNow
  if (minutes < 60) return copy.updatedMinutes(minutes)
  return copy.updatedHours(Math.floor(minutes / 60))
}

/** Ring stroke color by remaining share. */
function ringColor(remaining: number): string {
  if (remaining <= 15) return '#f2545b'
  if (remaining <= 40) return '#f5a524'
  return 'var(--fish-accent)'
}

/** One quota window. */
function MeterCard({ meter, copy, now, language }: {
  meter: BalanceMeter
  copy: Messages
  now: number
  language: string
}): JSX.Element {  const remaining = Math.max(0, 100 - meter.usedPercent)
  const radius = 40
  const circumference = 2 * Math.PI * radius
  const offset = circumference * (meter.usedPercent / 100)
  const label = copy.meters[meter.id] ?? meter.id
  const hint = copy.meterHint[meter.id] ?? ''
  const reset = meter.resetsAt === undefined ? '' : formatDuration(Date.parse(meter.resetsAt) - now, language)
  const limited = meter.status !== 'ok'
  return <article className={style.meter} data-limited={limited}>
    <div className={style.ring} data-empty={remaining === 0}>
      <svg viewBox="0 0 100 100" aria-hidden="true">
        <circle className={style.ringTrack} cx="50" cy="50" r={radius} />
        <circle className={style.ringValue} cx="50" cy="50" r={radius}
          stroke={ringColor(remaining)}
          strokeDasharray={`${circumference}`}
          strokeDashoffset={`${offset}`} />
      </svg>
      <span className={style.ringLabel}>
        <span className={style.ringNumber}>
          <strong>{remaining}</strong>
          <small>%</small>
        </span>
        <em>{copy.remaining}</em>
      </span>
    </div>
    <div className={style.meterCopy}>
      <div className={style.meterHead}>
        <h3>{label}</h3>
        <span className={style.status} data-limited={limited}>
          {limited ? copy.status.limited : copy.status.ok}
        </span>
      </div>
      <p className={style.meterHint}>{hint}</p>
      <p className={style.used}>{copy.used} <strong>{Math.min(100, Math.max(0, meter.usedPercent))}%</strong></p>
      <p className={style.reset}>
        {meter.resetsAt === undefined ? ''
          : <><strong>{reset || copy.resetSoon}</strong>{copy.resetAfter}</>}
      </p>
    </div>
  </article>
}

/** Inline configuration used when the plugin has no API key yet. */
function KeyForm({ form, language, compact = false, onSaved }: {
  form: ConfigForm<FatFishConfig>
  language: string
  compact?: boolean
  onSaved?: () => void
}): JSX.Element | null {
  const copy = messages(language).settings
  const snapshot = useSyncExternalStore(listener => form.subscribe(listener), () => form.getSnapshot())
  const saved = snapshot.status === 'ready' ? snapshot.value : undefined
  const [apiKey, setApiKey] = useState('')
  const [baseUrl, setBaseUrl] = useState('')
  const [cacheSeconds, setCacheSeconds] = useState('120')
  const [notice, setNotice] = useState('')
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const loaded = useRef(false)

  useEffect(() => {
    if (loaded.current || saved === undefined) return
    loaded.current = true
    // The key itself is never written back into the input: an empty field means
    // "keep the stored key", so the browser does not re-display a secret.
    setBaseUrl(saved.baseUrl)
    setCacheSeconds(String(saved.cacheSeconds))
  }, [saved])

  if (snapshot.status !== 'ready') {
    return <p className={style.notice} role="status">
      {snapshot.status === 'loading' ? copy.loading : copy.unavailable}
    </p>
  }
  const disabled = saving || !snapshot.writable
  const hasKey = (saved?.apiKey ?? '') !== ''

  async function save(): Promise<void> {
    setError('')
    setNotice('')
    setSaving(true)
    try {
      const seconds = Math.min(3600, Math.max(15, Math.round(Number(cacheSeconds) || 120)))
      const trimmed = apiKey.trim()
      const ops = [
        ...trimmed === '' ? [] : [{ op: 'set' as const, path: ['apiKey'], value: trimmed }],
        { op: 'set' as const, path: ['baseUrl'], value: baseUrl.trim() === '' ? 'https://opencode.ai' : baseUrl.trim() },
        { op: 'set' as const, path: ['cacheSeconds'], value: seconds },
      ]
      const accepted = await form.mutate(ops, snapshot.revision)
      if (!accepted) {
        setError(copy.conflict)
        return
      }
      setApiKey('')
      setNotice(copy.saved)
      onSaved?.()
    } catch {
      setError(copy.failed)
    } finally {
      setSaving(false)
    }
  }

  return <form className={compact ? `${style.form} ${style.formCompact}` : style.form} onSubmit={event => {
    event.preventDefault()
    void save()
  }}>
    <label className={style.field}>
      <span>{copy.apiKey}</span>
      <input type="password" autoComplete="off" spellCheck={false} value={apiKey} disabled={disabled}
        placeholder="sk-…" onChange={event => setApiKey(event.currentTarget.value)} />
      <small>{copy.apiKeyHint}</small>
    </label>
    {!compact && <>
      <label className={style.field}>
        <span>{copy.baseUrl}</span>
        <input value={baseUrl} disabled={disabled} spellCheck={false}
          placeholder="https://opencode.ai" onChange={event => setBaseUrl(event.currentTarget.value)} />
        <small>{copy.baseUrlHint}</small>
      </label>
      <label className={style.field}>
        <span>{copy.cacheSeconds}</span>
        <input inputMode="numeric" value={cacheSeconds} disabled={disabled}
          onChange={event => setCacheSeconds(event.currentTarget.value)} />
        <small>{copy.cacheSecondsHint}</small>
      </label>
    </>}
    <div className={style.formActions}>
      <button type="submit" className={style.primary} disabled={disabled}>{copy.save}</button>
      {!snapshot.writable && <small>{copy.readOnly}</small>}
      <span role="status" className={style.notice}>{notice}</span>
      {error !== '' && <span role="alert" className={style.error}>{error}</span>}
    </div>
  </form>
}

/** The sidebar panel itself. */
export function FatFishPanel({ store, form, locale }: PanelProps): JSX.Element {
  const state = useSyncExternalStore(store.subscribe, store.getSnapshot)
  const language = useLanguage(locale)
  const copy = messages(language)
  const now = useNow(1000)
  const [showAnyway, setShowAnyway] = useState(false)

  useEffect(() => {
    void store.refresh()
    const timer = setInterval(() => { void store.refresh() }, 60_000)
    return () => clearInterval(timer)
  }, [store])

  const route = state.route
  const pet = petRegistry.forProvider(route?.provider)
  const claimed = route !== undefined && pet.providers.includes(route.provider)
  const reading = state.balances.find(balance => balance.sourceId === pet.id)
  const goReading = state.balances.find(balance => balance.sourceId === 'opencode-go')
  const shown = claimed ? reading : showAnyway ? goReading : undefined
  const configured = store.configured()
  const mood: PetMood = configured && (claimed || showAnyway) ? moodFor(shown) : 'sleepy'
  const accent = mood === 'panic' ? '#f2545b' : mood === 'worried' ? '#f5a524' : pet.accent
  const accentSoft = mood === 'panic' ? '#ffd0d3' : mood === 'worried' ? '#ffe6bd' : pet.accentSoft
  const variables = {
    '--fish-accent': accent,
    '--fish-soft': accentSoft,
  } as CSSProperties

  const providerLabel = shown?.providerName
    ?? state.sources?.sources.find(source => source.providers.includes(route?.provider ?? ''))?.providerName
    ?? (route === undefined ? copy.noModel : route.provider)
  const moodLine = !configured ? copy.moods.sleepy
    : claimed || showAnyway ? copy.moods[mood] : copy.moods.sleepy
  const problems = shown === undefined ? state.problems : state.problems.filter(problem => problem.sourceId === shown.sourceId)

  return <div className={style.page} style={variables}>
    <section className={style.hero}>
      <div className={style.avatar}>{pet.render({ mood, size: 172 })}</div>
      <div className={style.heroCopy}>
        <p className={style.eyebrow}>{copy.currentModel}</p>
        <h2>{providerLabel}</h2>
        {route !== undefined && <p className={style.model}>{route.provider} / {route.model}</p>}
        <p className={style.bubble}>{moodLine}</p>
        <div className={style.heroMeta}>
          <span>{updatedText(state, copy, now)}</span>
          <button type="button" className={style.ghost} disabled={state.phase === 'loading'}
            onClick={() => { void store.refresh(true) }}>
            {state.phase === 'loading' ? copy.refreshing : copy.refresh}
          </button>
        </div>
      </div>
    </section>

    {!configured && <section className={style.callout}>
      <h3>{copy.notConfigured.title}</h3>
      <p>{copy.notConfigured.body}</p>
      {form === undefined
        ? <p className={style.notice}>{copy.settings.unavailable}</p>
        : <KeyForm form={form} language={language} compact />}
    </section>}

    {configured && !claimed && !showAnyway && <section className={style.callout}>
      <h3>{copy.wrongModel.title}</h3>
      <p>{copy.wrongModel.body(route?.provider ?? copy.noModel)}</p>
      {goReading !== undefined && <button type="button" className={style.ghost}
        onClick={() => setShowAnyway(true)}>{copy.wrongModel.action}</button>}
    </section>}

    {shown !== undefined && <section className={style.meters} aria-label={copy.title}>
      {shown.meters.map(meter => <MeterCard key={meter.id} meter={meter} copy={copy} now={now} language={language} />)}
    </section>}

    {configured && (claimed || showAnyway) && shown === undefined && state.phase === 'ready' && <section className={style.callout}>
      <h3>{copy.empty.title}</h3>
      <p>{copy.empty.body}</p>
    </section>}

    {problems.length > 0 && <section className={style.problems}>
      {problems.map(problem => <p key={problem.sourceId} role="alert">
        <strong>{problem.providerName}</strong>
        <span>{copy.failed[problem.code] ?? problem.message}</span>
        {copy.failed[problem.code] === undefined && problem.message !== '' && <span>{problem.message}</span>}
      </p>)}
    </section>}

    {state.error !== undefined && <p role="alert" className={style.error}>{state.error}</p>}

    <footer className={style.footer}>
      <span>{copy.tagline}</span>
      {showAnyway && <button type="button" className={style.link} onClick={() => setShowAnyway(false)}>
        {copy.currentModel}
      </button>}
    </footer>
  </div>
}

/** Settings page body, reusing the same form with every field visible. */
export function FatFishSettings({ form, locale }: {
  form: ConfigForm<FatFishConfig> | undefined
  locale: LocaleFace
}): JSX.Element {
  const language = useLanguage(locale)
  const copy = messages(language).settings
  return <div className={style.settingsPage}>
    <header className={style.settingsHeading}>
      <h2>{copy.title}</h2>
      <p>{copy.intro}</p>
    </header>
    {form === undefined ? <p className={style.notice}>{copy.unavailable}</p> : <KeyForm form={form} language={language} />}
  </div>
}
