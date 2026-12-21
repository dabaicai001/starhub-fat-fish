/**
 * OpenCode Go quota source.
 *
 * Reads the official usage endpoint documented at
 * https://opencode.ai/docs/console/go/ — `GET /inference/go/v1/usage` with the
 * user's Go key as a bearer token. The response carries one meter per limit:
 * the rolling five-hour window, the weekly window, and the monthly allowance.
 *
 * @module @starhub/dsh-fat-fish/host/opencode-go
 */

import type { BalanceMeter, BalanceProblem, SourceOutcome } from '../shared/protocol.ts'
import type { BalanceSource } from './registry.ts'

/** Endpoint paths, most specific first; the Zen path is the one the desktop widgets use. */
const USAGE_PATHS = ['/zen/go/v1/usage', '/inference/go/v1/usage'] as const

/** Window ids the endpoint reports, in the order the panel shows them. */
const WINDOWS = ['rolling', 'weekly', 'monthly'] as const

/** Configuration the source reads on every request, so edits apply without a reload. */
export interface OpencodeGoOptions {
  /** Current Go API key; an empty string means the source is not configured. */
  apiKey: () => string
  /** Current base URL, such as `https://opencode.ai`. */
  baseUrl: () => string
  /** Where the resolved key came from. */
  keySource: () => 'config' | 'dsh' | 'none'
}

/** One parsed meter, or the reason the payload was unusable. */
export type ParsedUsage =
  | { ok: true; meters: BalanceMeter[] }
  | { ok: false; code: 'invalid-response'; message: string }

/**
 * Turn the usage payload into meters, tolerating extra fields.
 * @param payload - decoded JSON body of the usage endpoint.
 * @returns parsed meters, or an invalid-response reason.
 */
export function parseUsage(payload: unknown): ParsedUsage {
  if (typeof payload !== 'object' || payload === null) return { ok: false, code: 'invalid-response', message: 'The usage response is not an object.' }
  const usage = (payload as Record<string, unknown>).usage
  if (typeof usage !== 'object' || usage === null) return { ok: false, code: 'invalid-response', message: 'The usage response has no usage field.' }
  const meters: BalanceMeter[] = []
  for (const window of WINDOWS) {
    const raw = (usage as Record<string, unknown>)[window]
    if (typeof raw !== 'object' || raw === null) continue
    const record = raw as Record<string, unknown>
    const percent = record.percent
    if (typeof percent !== 'number' || !Number.isFinite(percent)) continue
    const usedPercent = Math.min(100, Math.max(0, Math.round(percent)))
    const status = record.status === 'ok' ? 'ok' : 'limited'
    const resetMs = typeof record.resetsAt === 'string' && record.resetsAt !== '' ? Date.parse(record.resetsAt) : Number.NaN
    const resetsAt = Number.isFinite(resetMs) ? new Date(resetMs).toISOString() : undefined
    meters.push({ kind: 'percent', id: window, usedPercent, status, ...resetsAt === undefined ? {} : { resetsAt } })
  }
  if (meters.length === 0) return { ok: false, code: 'invalid-response', message: 'The usage response carries no quota window.' }
  return { ok: true, meters }
}

/**
 * Build the OpenCode Go source.
 * @param options - live accessors of the plugin configuration.
 * @returns a source answering for the `opencode-go` model provider.
 */
export function createOpencodeGoSource(options: OpencodeGoOptions): BalanceSource {
  return {
    id: 'opencode-go',
    providerName: 'OpenCode Go',
    providers: ['opencode-go', 'opencode'],
    ready: () => options.apiKey().trim() !== '',
    keySource: options.keySource,
    async fetch(signal: AbortSignal): Promise<SourceOutcome> {
      const apiKey = options.apiKey().trim()
      if (apiKey === '') {
        return { ok: false, problem: problem('not-configured', 'Add an OpenCode Go API key in the plugin settings.') }
      }
      let response: Response | undefined
      let lastError: unknown
      for (const path of USAGE_PATHS) {
        let url: URL
        try {
          url = new URL(path, normalizeBase(options.baseUrl()))
        } catch {
          return { ok: false, problem: problem('unsupported', 'The configured base URL is not a valid HTTP URL.') }
        }
        try {
          const attempt = await fetch(url, {
            method: 'GET',
            redirect: 'error',
            headers: {
              authorization: `Bearer ${apiKey}`,
              accept: 'application/json',
              'user-agent': 'starhub-fat-fish/0.2 (+https://github.com/dabaicai001/starhub-fat-fish)',
            },
            signal,
          })
          if (attempt.status === 404) {
            await discard(attempt)
            continue
          }
          response = attempt
          break
        } catch (error: unknown) {
          lastError = error
          break
        }
      }
      if (response === undefined) {
        if (signal.aborted) throw lastError ?? new Error('aborted')
        return {
          ok: false,
          problem: problem('network', lastError instanceof Error ? lastError.message : 'The usage request failed.'),
        }
      }

      if (response.status === 401) {
        await discard(response)
        return { ok: false, problem: problem('unauthorized', 'OpenCode rejected the API key (HTTP 401).') }
      }
      if (response.status === 403) {
        const message = await entitlementMessage(response)
        return { ok: false, problem: problem('forbidden', message ?? 'This key is not covered by an OpenCode Go subscription.') }
      }
      if (!response.ok) {
        await discard(response)
        return { ok: false, problem: problem('network', `The usage endpoint answered HTTP ${response.status}.`) }
      }

      let payload: unknown
      try {
        payload = await response.json()
      } catch {
        return { ok: false, problem: problem('invalid-response', 'The usage response is not valid JSON.') }
      }
      const parsed = parseUsage(payload)
      if (!parsed.ok) return { ok: false, problem: problem(parsed.code, parsed.message) }
      return {
        ok: true,
        balance: {
          sourceId: 'opencode-go',
          providerName: 'OpenCode Go',
          meters: parsed.meters,
          primaryMeterId: 'rolling',
          fetchedAt: Date.now(),
        },
      }
    },
  }

  function problem(code: BalanceProblem['code'], message: string): BalanceProblem {
    return { sourceId: 'opencode-go', providerName: 'OpenCode Go', code, message }
  }
}

/** Ensure the base URL ends with a slash so the endpoint path replaces nothing. */
function normalizeBase(baseUrl: string): string {
  const trimmed = baseUrl.trim() === '' ? 'https://opencode.ai' : baseUrl.trim()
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

/** Read the entitlement message out of a 403 body, when it is the documented shape. */
async function entitlementMessage(response: Response): Promise<string | undefined> {
  try {
    const body = await response.json() as unknown
    if (typeof body !== 'object' || body === null) return undefined
    const error = (body as Record<string, unknown>).error
    if (typeof error !== 'object' || error === null) return undefined
    const message = (error as Record<string, unknown>).message
    return typeof message === 'string' && message !== '' ? message : undefined
  } catch {
    return undefined
  }
}
