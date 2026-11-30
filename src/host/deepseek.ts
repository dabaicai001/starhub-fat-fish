/**
 * DeepSeek wallet source.
 *
 * Reads the documented balance endpoint — `GET /user/balance` with the user's
 * DeepSeek API key, returning `balance_infos[]` per currency. Unlike a quota,
 * this is money, so the panel renders it as an amount instead of a percentage.
 *
 * @module @starhub/dsh-fat-fish/host/deepseek
 */

import type { AmountMeter, BalanceProblem, SourceOutcome } from '../shared/protocol.ts'
import type { BalanceSource } from './registry.ts'

/** Endpoint path appended to the configured base URL. */
const BALANCE_PATH = '/user/balance'

/** Configuration the source reads on every request. */
export interface DeepseekOptions {
  /** Current DeepSeek API key; an empty string means the source is not configured. */
  apiKey: () => string
  /** Current base URL, such as `https://api.deepseek.com`. */
  baseUrl: () => string
  /** Where the resolved key came from. */
  keySource: () => 'config' | 'dsh' | 'none'
}

/** One parsed wallet entry, or the reason the payload was unusable. */
export type ParsedBalance =
  | { ok: true; meters: AmountMeter[]; note?: string }
  | { ok: false; code: 'invalid-response'; message: string }

/**
 * Turn the balance payload into amount meters, tolerating extra fields.
 * @param payload - decoded JSON body of the balance endpoint.
 * @returns parsed wallets, or an invalid-response reason.
 */
export function parseBalance(payload: unknown): ParsedBalance {
  if (typeof payload !== 'object' || payload === null) return { ok: false, code: 'invalid-response', message: 'The balance response is not an object.' }
  const record = payload as Record<string, unknown>
  const infos = record.balance_infos
  if (!Array.isArray(infos) || infos.length === 0) return { ok: false, code: 'invalid-response', message: 'The balance response carries no wallet.' }
  const available = record.is_available !== false
  const meters: AmountMeter[] = []
  let granted: number | undefined
  let toppedUp: number | undefined
  for (const raw of infos) {
    if (typeof raw !== 'object' || raw === null) continue
    const wallet = raw as Record<string, unknown>
    const total = Number(wallet.total_balance)
    if (!Number.isFinite(total)) continue
    const currency = typeof wallet.currency === 'string' && wallet.currency !== '' ? wallet.currency : 'CNY'
    meters.push({
      kind: 'amount',
      id: currency,
      remaining: total,
      currency,
      status: available ? 'ok' : 'limited',
    })
    const grant = Number(wallet.granted_balance)
    if (Number.isFinite(grant) && grant > 0) granted = (granted ?? 0) + grant
    const topUp = Number(wallet.topped_up_balance)
    if (Number.isFinite(topUp) && topUp > 0) toppedUp = (toppedUp ?? 0) + topUp
  }
  if (meters.length === 0) return { ok: false, code: 'invalid-response', message: 'The balance response carries no usable amount.' }
  const parts: string[] = []
  if (granted !== undefined) parts.push(`granted ${granted.toFixed(2)}`)
  if (toppedUp !== undefined) parts.push(`topped up ${toppedUp.toFixed(2)}`)
  return {
    ok: true,
    meters,
    ...parts.length === 0 ? {} : { note: parts.join(' · ') },
  }
}

/**
 * Build the DeepSeek wallet source.
 * @param options - live accessors of the plugin configuration.
 * @returns a source answering for the DeepSeek model providers.
 */
export function createDeepseekSource(options: DeepseekOptions): BalanceSource {
  return {
    id: 'deepseek',
    providerName: 'DeepSeek',
    providers: ['deepseek', 'deepseek-account', 'deepseek-api'],
    ready: () => options.apiKey().trim() !== '',
    keySource: options.keySource,
    async fetch(signal: AbortSignal): Promise<SourceOutcome> {
      const apiKey = options.apiKey().trim()
      if (apiKey === '') {
        return { ok: false, problem: problem('not-configured', 'Add a DeepSeek API key in the plugin settings.') }
      }
      let url: URL
      try {
        url = new URL(BALANCE_PATH, normalizeBase(options.baseUrl()))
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
            'user-agent': 'starhub-fat-fish/0.2 (+https://github.com/dabaicai001/starhub-fat-fish)',
          },
          signal,
        })
      } catch (error: unknown) {
        if (signal.aborted) throw error
        return { ok: false, problem: problem('network', error instanceof Error ? error.message : 'The balance request failed.') }
      }

      if (response.status === 401) {
        await discard(response)
        return { ok: false, problem: problem('unauthorized', 'DeepSeek rejected the API key (HTTP 401).') }
      }
      if (response.status === 403 || response.status === 402) {
        await discard(response)
        return { ok: false, problem: problem('forbidden', `DeepSeek refused the balance request (HTTP ${response.status}).`) }
      }
      if (!response.ok) {
        await discard(response)
        return { ok: false, problem: problem('network', `The balance endpoint answered HTTP ${response.status}.`) }
      }

      let payload: unknown
      try {
        payload = await response.json()
      } catch {
        return { ok: false, problem: problem('invalid-response', 'The balance response is not valid JSON.') }
      }
      const parsed = parseBalance(payload)
      if (!parsed.ok) return { ok: false, problem: problem(parsed.code, parsed.message) }
      return {
        ok: true,
        balance: {
          sourceId: 'deepseek',
          providerName: 'DeepSeek',
          meters: parsed.meters,
          fetchedAt: Date.now(),
          ...parsed.note === undefined ? {} : { note: parsed.note },
        },
      }
    },
  }

  function problem(code: BalanceProblem['code'], message: string): BalanceProblem {
    return { sourceId: 'deepseek', providerName: 'DeepSeek', code, message }
  }
}

/** Ensure the base URL ends with a slash so the endpoint path replaces nothing. */
function normalizeBase(baseUrl: string): string {
  const trimmed = baseUrl.trim() === '' ? 'https://api.deepseek.com' : baseUrl.trim()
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
