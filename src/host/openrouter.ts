/**
 * OpenRouter credit source.
 *
 * `GET /api/v1/credits` returns purchased credits and lifetime usage; what is
 * left is the difference. That is money in USD, not a percentage.
 *
 * @module @starhub/dsh-fat-fish/host/openrouter
 */

import type { AmountMeter, BalanceProblem, SourceOutcome } from '../shared/protocol.ts'
import type { BalanceSource } from './registry.ts'

/** Endpoint path appended to the configured base URL. */
const CREDITS_PATH = '/api/v1/credits'

/** Configuration the source reads on every request. */
export interface OpenrouterOptions {
  apiKey: () => string
  baseUrl: () => string
  keySource: () => 'config' | 'dsh' | 'none'
}

/** One parsed wallet, or the reason the payload was unusable. */
export type ParsedOpenrouter =
  | { ok: true; meters: AmountMeter[]; note?: string }
  | { ok: false; code: 'invalid-response'; message: string }

/**
 * Turn the credits payload into one amount meter.
 * @param payload - decoded JSON body of the credits endpoint.
 * @returns the parsed wallet, or an invalid-response reason.
 */
export function parseOpenrouter(payload: unknown): ParsedOpenrouter {
  if (typeof payload !== 'object' || payload === null) {
    return { ok: false, code: 'invalid-response', message: 'The credits response is not an object.' }
  }
  const data = (payload as Record<string, unknown>).data
  if (typeof data !== 'object' || data === null) {
    return { ok: false, code: 'invalid-response', message: 'The credits response carries no data field.' }
  }
  const record = data as Record<string, unknown>
  const total = Number(record.total_credits)
  if (!Number.isFinite(total)) {
    return { ok: false, code: 'invalid-response', message: 'The credits response carries no usable amount.' }
  }
  const used = Number(record.total_usage)
  const remaining = Number.isFinite(used) ? total - used : total
  return {
    ok: true,
    meters: [{
      kind: 'amount',
      id: 'USD',
      remaining,
      currency: 'USD',
      total,
      status: remaining <= 0 ? 'limited' : 'ok',
    }],
    ...Number.isFinite(used) ? { note: `used ${used.toFixed(2)} of ${total.toFixed(2)}` } : {},
  }
}

/**
 * Build the OpenRouter source.
 * @param options - live accessors of the plugin configuration.
 * @returns a source answering for the OpenRouter model provider.
 */
export function createOpenrouterSource(options: OpenrouterOptions): BalanceSource {
  return {
    id: 'openrouter',
    providerName: 'OpenRouter',
    providers: ['openrouter'],
    ready: () => options.apiKey().trim() !== '',
    keySource: options.keySource,
    async fetch(signal: AbortSignal): Promise<SourceOutcome> {
      const apiKey = options.apiKey().trim()
      if (apiKey === '') {
        return { ok: false, problem: problem('not-configured', 'Add an OpenRouter API key in the plugin settings.') }
      }
      let url: URL
      try {
        url = new URL(CREDITS_PATH, normalizeBase(options.baseUrl()))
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
        return { ok: false, problem: problem('network', error instanceof Error ? error.message : 'The credits request failed.') }
      }

      if (response.status === 401) {
        await discard(response)
        return { ok: false, problem: problem('unauthorized', 'OpenRouter rejected the API key (HTTP 401).') }
      }
      if (!response.ok) {
        await discard(response)
        return { ok: false, problem: problem('network', `The credits endpoint answered HTTP ${response.status}.`) }
      }

      let payload: unknown
      try {
        payload = await response.json()
      } catch {
        return { ok: false, problem: problem('invalid-response', 'The credits response is not valid JSON.') }
      }
      const parsed = parseOpenrouter(payload)
      if (!parsed.ok) return { ok: false, problem: problem(parsed.code, parsed.message) }
      return {
        ok: true,
        balance: {
          sourceId: 'openrouter',
          providerName: 'OpenRouter',
          meters: parsed.meters,
          fetchedAt: Date.now(),
          ...parsed.note === undefined ? {} : { note: parsed.note },
        },
      }
    },
  }

  function problem(code: BalanceProblem['code'], message: string): BalanceProblem {
    return { sourceId: 'openrouter', providerName: 'OpenRouter', code, message }
  }
}

/** Ensure the base URL ends with a slash so the endpoint path replaces nothing. */
function normalizeBase(baseUrl: string): string {
  const trimmed = baseUrl.trim() === '' ? 'https://openrouter.ai' : baseUrl.trim()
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
