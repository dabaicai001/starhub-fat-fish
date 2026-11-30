/**
 * Kimi / Moonshot wallet source.
 *
 * `GET /v1/users/me/balance` reports the account wallet in CNY. Kimi's coding
 * plan also has a usage endpoint, but the wallet is the figure a user budgets
 * against, so this source reports money.
 *
 * @module @starhub/dsh-fat-fish/host/moonshot
 */

import type { AmountMeter, BalanceProblem, SourceOutcome } from '../shared/protocol.ts'
import type { BalanceSource } from './registry.ts'

/** Endpoint path appended to the configured base URL. */
const BALANCE_PATH = '/v1/users/me/balance'

/** Configuration the source reads on every request. */
export interface MoonshotOptions {
  apiKey: () => string
  baseUrl: () => string
  keySource: () => 'config' | 'dsh' | 'none'
}

/** One parsed wallet, or the reason the payload was unusable. */
export type ParsedMoonshot =
  | { ok: true; meters: AmountMeter[] }
  | { ok: false; code: 'invalid-response'; message: string }

/**
 * Turn the balance payload into one amount meter.
 * @param payload - decoded JSON body of the balance endpoint.
 * @param currency - ISO code to report the money in.
 * @returns the parsed wallet, or an invalid-response reason.
 */
export function parseMoonshot(payload: unknown, currency = 'CNY'): ParsedMoonshot {
  if (typeof payload !== 'object' || payload === null) {
    return { ok: false, code: 'invalid-response', message: 'The balance response is not an object.' }
  }
  const data = (payload as Record<string, unknown>).data
  if (typeof data !== 'object' || data === null) {
    return { ok: false, code: 'invalid-response', message: 'The balance response carries no data field.' }
  }
  const wallet = data as Record<string, unknown>
  const available = Number(wallet.available_balance)
  if (!Number.isFinite(available)) {
    return { ok: false, code: 'invalid-response', message: 'The balance response carries no usable amount.' }
  }
  const cash = Number(wallet.cash_balance)
  const voucher = Number(wallet.voucher_balance)
  const parts: string[] = []
  if (Number.isFinite(cash) && cash > 0) parts.push(`cash ${cash.toFixed(2)}`)
  if (Number.isFinite(voucher) && voucher > 0) parts.push(`voucher ${voucher.toFixed(2)}`)
  return {
    ok: true,
    meters: [{
      kind: 'amount',
      id: currency,
      remaining: available,
      currency,
      status: available <= 0 ? 'limited' : 'ok',
    }],
  }
}

/**
 * Build the Kimi / Moonshot source.
 * @param options - live accessors of the plugin configuration.
 * @returns a source answering for the Moonshot and Kimi model providers.
 */
export function createMoonshotSource(options: MoonshotOptions): BalanceSource {
  return {
    id: 'moonshot',
    providerName: 'Kimi / Moonshot',
    providers: ['moonshot', 'moonshot-intl', 'kimi', 'kimi-coding'],
    ready: () => options.apiKey().trim() !== '',
    keySource: options.keySource,
    async fetch(signal: AbortSignal): Promise<SourceOutcome> {
      const apiKey = options.apiKey().trim()
      if (apiKey === '') {
        return { ok: false, problem: problem('not-configured', 'Add a Moonshot API key in the plugin settings.') }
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
            'user-agent': 'starhub-fat-fish/0.4 (+https://github.com/dabaicai001/starhub-fat-fish)',
          },
          signal,
        })
      } catch (error: unknown) {
        if (signal.aborted) throw error
        return { ok: false, problem: problem('network', error instanceof Error ? error.message : 'The balance request failed.') }
      }

      if (response.status === 401) {
        await discard(response)
        return { ok: false, problem: problem('unauthorized', 'Moonshot rejected the API key (HTTP 401).') }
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
      const parsed = parseMoonshot(payload, options.baseUrl().includes('moonshot.ai') ? 'USD' : 'CNY')
      if (!parsed.ok) return { ok: false, problem: problem(parsed.code, parsed.message) }
      return {
        ok: true,
        balance: {
          sourceId: 'moonshot',
          providerName: 'Kimi / Moonshot',
          meters: parsed.meters,
          fetchedAt: Date.now(),
        },
      }
    },
  }

  function problem(code: BalanceProblem['code'], message: string): BalanceProblem {
    return { sourceId: 'moonshot', providerName: 'Kimi / Moonshot', code, message }
  }
}

/** Ensure the base URL ends with a slash so the endpoint path replaces nothing. */
function normalizeBase(baseUrl: string): string {
  const trimmed = baseUrl.trim() === '' ? 'https://api.moonshot.cn' : baseUrl.trim()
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
