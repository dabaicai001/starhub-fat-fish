import assert from 'node:assert/strict'
import test from 'node:test'
import { parseMinimax } from '../src/host/minimax.ts'
import { parseMoonshot } from '../src/host/moonshot.ts'
import { parseOpenrouter } from '../src/host/openrouter.ts'

const general = {
  interval: {
    current_interval_remaining_percent: 74,
    current_interval_status: 1,
    end_time: 1796040000000,
  },
  weekly: {
    current_weekly_remaining_percent: 90,
    current_weekly_status: 1,
    weekly_end_time: 1796572800000,
  },
}

test('minimax converts remaining shares into used windows', () => {
  const parsed = parseMinimax({
    model_remains: [
      { model_name: 'general', ...general.interval, ...general.weekly },
      { model_name: 'video', current_interval_remaining_percent: 100 },
    ],
  })
  assert.equal(parsed.ok, true)
  if (!parsed.ok) return
  assert.deepEqual(parsed.meters.map(meter => [meter.id, meter.usedPercent]), [['interval', 26], ['weekly', 10]])
  assert.equal(parsed.meters[0]?.resetsAt, new Date(1796040000000).toISOString())
})

test('minimax marks a used-up window limited', () => {
  const parsed = parseMinimax({
    model_remains: [{ model_name: 'general', current_interval_remaining_percent: 0, current_interval_status: 3 }],
  })
  assert.equal(parsed.ok, true)
  if (!parsed.ok) return
  assert.equal(parsed.meters[0]?.usedPercent, 100)
  assert.equal(parsed.meters[0]?.status, 'limited')
})

test('minimax rejects a payload without entries or windows', () => {
  assert.equal(parseMinimax({}).ok, false)
  assert.equal(parseMinimax({ model_remains: [] }).ok, false)
  assert.equal(parseMinimax({ model_remains: [{ model_name: 'general' }] }).ok, false)
})

test('moonshot reads the wallet amount', () => {
  const parsed = parseMoonshot({ data: { available_balance: 49.58, cash_balance: 49.58, voucher_balance: 0 } })
  assert.equal(parsed.ok, true)
  if (!parsed.ok) return
  assert.equal(parsed.meters[0]?.kind, 'amount')
  assert.equal(parsed.meters[0]?.remaining, 49.58)
  assert.equal(parsed.meters[0]?.currency, 'CNY')
})

test('moonshot marks an empty wallet limited and rejects junk', () => {
  const empty = parseMoonshot({ data: { available_balance: 0 } })
  assert.equal(empty.ok, true)
  if (!empty.ok) return
  assert.equal(empty.meters[0]?.status, 'limited')
  assert.equal(parseMoonshot({ data: {} }).ok, false)
  assert.equal(parseMoonshot(null).ok, false)
})

test('openrouter subtracts usage from credits', () => {
  const parsed = parseOpenrouter({ data: { total_credits: 10, total_usage: 2.5 } })
  assert.equal(parsed.ok, true)
  if (!parsed.ok) return
  assert.equal(parsed.meters[0]?.remaining, 7.5)
  assert.equal(parsed.meters[0]?.currency, 'USD')
  assert.equal(parsed.meters[0]?.status, 'ok')
  assert.match(parsed.note ?? '', /used 2\.50 of 10\.00/u)
})

test('openrouter rejects a payload without credits', () => {
  assert.equal(parseOpenrouter({}).ok, false)
  assert.equal(parseOpenrouter({ data: { total_usage: 1 } }).ok, false)
})
