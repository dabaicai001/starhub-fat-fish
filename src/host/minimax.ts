/**
 * MiniMax coding-plan quota source.
 *
 * `GET /v1/api/openplatform/coding_plan/remains` returns one entry per model
 * family (`general` for text, `video` for video) with the remaining share of a
 * rolling interval window and a weekly window. The endpoint reports what is
 * LEFT, so the meters convert to "used" before leaving this module.
 *
 * @module @starhub/dsh-fat-fish/host/minimax
 */

import type { BalanceProblem, PercentMeter, SourceOutcome } from '../shared/protocol.ts'
import type { BalanceSource } from './registry.ts'

/** Endpoint path appended to the configured base URL. */
const REMAINS_PATH = '/v1/api/openplatform/coding_plan/remains'

/** Model family the panel reports; video quotas are not what a coding session consumes. */
const TEXT_FAMILY = 'general'

/** Configuration the source reads on every request. */
export interface MinimaxOptions {
  /** Current MiniMax API key; an empty string means the source is not configured. */
  apiKey: () => string
  /** Current base URL, such as `https://api.minimaxi.com`. */
  baseUrl: () => string
  /** Where the resolved key came from. */
  keySource: () => 'config' | 'dsh' | 'none'
}

/** One parsed window, or the reason the payload was unusable. */
export type ParsedMinimax =
  | { ok: true; meters: PercentMeter[] }
  | { ok: false; code: 'invalid-response'; message: string }

/**
 * Turn the remains payload into two percentage windows.
 * @param payload - decoded JSON body of the remains endpoint.
 * @returns parsed windows, or an invalid-response reason.
 */
export function parseMinimax(payload: unknown): ParsedMinimax {
  if (typeof payload !== 'object' || payload === null) {
    return { ok: false, code: 'invalid-response', message: 'The quota response is not an object.' }
  }
  const entries = (payload as Record<string, unknown>).model_remains
  if (!Array.isArray(entries) || entries.length === 0) {
    return { ok: false, code: 'invalid-response', message: 'The quota response carries no model entry.' }
  }
  const record = entries
    .map(entry => (typeof entry === 'object' && entry !== null ? entry as Record<string, unknown> : undefined))
    .find(entry => entry?.model_name === TEXT_FAMILY)
    ?? entries.find(entry => typeof entry === 'object' && entry !== null) as Record<string, unknown> | undefined
  if (record === undefined) {
    return { ok: false, code: 'invalid-response', message: 'The quota response carries no usable model entry.' }
  }

  const meters: PercentMeter[] = []
  const intervalRemaining = numberOf(record.current_interval_remaining_percent)
  if (intervalRemaining !== undefined) {
    meters.push({
      kind: 'percent',
      id: 'interval',
      usedPercent: clamp(100 - intervalRemaining),
      status: statusOf(record.current_interval_status, intervalRemaining),
      ...resetOf(record.end_time),
    })
  }
  const weeklyRemaining = numberOf(record.current_weekly_remaining_percent)
  if (weeklyRemaining !== undefined) {
    meters.push({
      kind: 'percent',
      id: 'weekly',
      usedPercent: clamp(100 - weeklyRemaining),
      status: statusOf(record.current_weekly_status, weeklyRemaining),
      ...resetOf(record.weekly_end_time),
    })
  }
  if (meters.length === 0) {
    return { ok: false, code: 'invalid-response', message: 'The quota response carries no usable window.' }
  }
  return { ok: true, meters }
}

/**
 * Build the MiniMax source.
 * @param options - live accessors of the plugin configuration.
 * @returns a source answering for the MiniMax model providers.
 */
export function createMinimaxSource(options: MinimaxOptions): BalanceSource {
  return {
    id: 'minimax',
    providerName: 'MiniMax',
    providers: ['minimax-cn', 'minimax', 'minimax-intl'],
    ready: () => options.apiKey().trim() !== '',
    keySource: options.keySource,
    async fetch(signal: AbortSignal): Promise<SourceOutcome> {
      const apiKey = options.apiKey().trim()
      if (apiKey === '') {
        return { ok: false, problem: problem('not-configured', 'Add a MiniMax API key in the plugin settings.') }
      }
      let url: URL
      try {
        url = new URL(REMAINS_PATH, normalizeBase(options.baseUrl()))
      } catch {
        return { ok: false, problem: problem('unsupported', 'The configured base URL is not a valid HTTP URL.') }
      }

      let response: Response
      try {
        response = await fetch(url, {
          method: 'GET',
          redirect: 'error',
          headers: {
            authorization: `Bearer ${apiKey}`,
            accept: 'application/json',
            'user-agent': 'starhub-fat-fish/0.4 (+https://github.com/dabaicai001/starhub-fat-fish)',
          },
          signal,
        })
      } catch (error: unknown) {
        if (signal.aborted) throw error
        return { ok: false, problem: problem('network', error instanceof Error ? error.message : 'The quota request failed.') }
      }

      if (response.status === 401) {
        await discard(response)
        return { ok: false, problem: problem('unauthorized', 'MiniMax rejected the API key (HTTP 401).') }
      }
      if (response.status === 403) {
        await discard(response)
        return { ok: false, problem: problem('forbidden', 'This key is not covered by a MiniMax coding plan.') }
      }
      if (!response.ok) {
        await discard(response)
        return { ok: false, problem: problem('network', `The quota endpoint answered HTTP ${response.status}.`) }
      }

      let payload: unknown
      try {
        payload = await response.json()
      } catch {
        return { ok: false, problem: problem('invalid-response', 'The quota response is not valid JSON.') }
      }
      const parsed = parseMinimax(payload)
      if (!parsed.ok) return { ok: false, problem: problem(parsed.code, parsed.message) }
      return {
        ok: true,
        balance: {
          sourceId: 'minimax',
          providerName: 'MiniMax',
          meters: parsed.meters,
          primaryMeterId: 'interval',
          fetchedAt: Date.now(),
        },
      }
    },
  }

  function problem(code: BalanceProblem['code'], message: string): BalanceProblem {
    return { sourceId: 'minimax', providerName: 'MiniMax', code, message }
  }
}

/** Clamp one percentage. */
function clamp(value: number): number {
  return Math.min(100, Math.max(0, Math.round(value)))
}

/** Read a finite number, or undefined. */
function numberOf(value: unknown): number | undefined {
  return typeof value === 'number' && Number.isFinite(value) ? value : undefined
}

/** Status from the provider code plus the remaining share. */
function statusOf(code: unknown, remaining: number): 'ok' | 'limited' {
  return remaining <= 0 || code === 3 ? 'limited' : 'ok'
}

/** Turn an epoch-millisecond reset into an ISO string. */
function resetOf(value: unknown): { resetsAt?: string } {
  const epoch = numberOf(value)
  if (epoch === undefined) return {}
  const date = new Date(epoch)
  return Number.isNaN(date.getTime()) ? {} : { resetsAt: date.toISOString() }
}

/** Ensure the base URL ends with a slash so the endpoint path replaces nothing. */
function normalizeBase(baseUrl: string): string {
  const trimmed = baseUrl.trim() === '' ? 'https://api.minimaxi.com' : baseUrl.trim()
  return trimmed.endsWith('/') ? trimmed : `${trimmed}/`
}

/** Release an unread body so the connection can be reused. */
async function discard(response: Response): Promise<void> {
  try {
    await response.body?.cancel()
  } catch {
    /* the body is already gone */
  }
}
