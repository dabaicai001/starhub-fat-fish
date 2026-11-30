import assert from 'node:assert/strict'
import test from 'node:test'
import { parseBalance } from '../src/host/deepseek.ts'

test('parses one wallet per currency', () => {
  const parsed = parseBalance({
    is_available: true,
    balance_infos: [{ currency: 'CNY', total_balance: '110.00', granted_balance: '10.00', topped_up_balance: '100.00' }],
  })
  assert.equal(parsed.ok, true)
  if (!parsed.ok) return
  assert.equal(parsed.meters.length, 1)
  assert.equal(parsed.meters[0]?.kind, 'amount')
  assert.equal(parsed.meters[0]?.remaining, 110)
  assert.equal(parsed.meters[0]?.currency, 'CNY')
  assert.equal(parsed.meters[0]?.status, 'ok')
  assert.match(parsed.note ?? '', /granted 10\.00/u)
})

test('marks the wallet limited when the account is unavailable', () => {
  const parsed = parseBalance({ is_available: false, balance_infos: [{ currency: 'USD', total_balance: '0.00' }] })
  assert.equal(parsed.ok, true)
  if (!parsed.ok) return
  assert.equal(parsed.meters[0]?.status, 'limited')
})

test('keeps multiple currencies', () => {
  const parsed = parseBalance({
    is_available: true,
    balance_infos: [
      { currency: 'CNY', total_balance: '7.50' },
      { currency: 'USD', total_balance: '1.25' },
    ],
  })
  assert.equal(parsed.ok, true)
  if (!parsed.ok) return
  assert.deepEqual(parsed.meters.map(meter => meter.currency), ['CNY', 'USD'])
})

test('rejects a payload without wallets', () => {
  assert.equal(parseBalance({ is_available: true }).ok, false)
  assert.equal(parseBalance({ balance_infos: [] }).ok, false)
  assert.equal(parseBalance({ balance_infos: [{ currency: 'CNY', total_balance: 'oops' }] }).ok, false)
})
