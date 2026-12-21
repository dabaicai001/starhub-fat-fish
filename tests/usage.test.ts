import assert from 'node:assert/strict'
import test from 'node:test'
import { parseUsage } from '../src/host/opencode-go.ts'

test('parses the three documented quota windows', () => {
  const parsed = parseUsage({
    usage: {
      rolling: { status: 'ok', percent: 30, resetsAt: '2026-11-21T15:00:00.000Z' },
      weekly: { status: 'rate-limited', percent: 100, resetsAt: '2026-11-23T00:00:00.000Z' },
      monthly: { status: 'ok', percent: 50, resetsAt: '2026-12-01T00:00:00.000Z' },
    },
  })
  assert.equal(parsed.ok, true)
  if (!parsed.ok) return
  assert.deepEqual(parsed.meters.map(meter => meter.id), ['rolling', 'weekly', 'monthly'])
  assert.equal((parsed.meters[0] as { usedPercent?: number }).usedPercent, 30)
  assert.equal(parsed.meters[1]?.status, 'limited')
  assert.equal(parsed.meters[2]?.resetsAt, '2026-12-01T00:00:00.000Z')
})

test('clamps percentages and ignores unknown windows', () => {
  const parsed = parseUsage({
    usage: {
      rolling: { status: 'ok', percent: 140 },
      monthly: { status: 'ok', percent: -6 },
      extra: { status: 'ok', percent: 10 },
    },
  })
  assert.equal(parsed.ok, true)
  if (!parsed.ok) return
  assert.deepEqual(parsed.meters.map(meter => [meter.id, (meter as { usedPercent?: number }).usedPercent]), [['rolling', 100], ['monthly', 0]])
  assert.equal(parsed.meters[0]?.resetsAt, undefined)
})

test('rejects a payload without usage', () => {
  const parsed = parseUsage({ error: { type: 'EntitlementError' } })
  assert.equal(parsed.ok, false)
  if (parsed.ok) return
  assert.equal(parsed.code, 'invalid-response')
})

test('rejects a payload with no usable window', () => {
  const parsed = parseUsage({ usage: { rolling: { status: 'ok' } } })
  assert.equal(parsed.ok, false)
})

test('drops an unparseable reset timestamp instead of rendering NaN', () => {
  const parsed = parseUsage({ usage: { rolling: { status: 'ok', percent: 20, resetsAt: 'not-a-date' } } })
  assert.equal(parsed.ok, true)
  if (!parsed.ok) return
  assert.equal(parsed.meters[0]?.resetsAt, undefined)
})
