import assert from 'node:assert/strict'
import test from 'node:test'
import { redactSecrets } from '@deepseek-ai/dsh-settings'
import { Config } from '../src/host/index.ts'

const secrets = {
  apiKey: 'sk-opencode-secret',
  deepseekApiKey: 'sk-deepseek-secret',
  minimaxApiKey: 'sk-minimax-secret',
  moonshotApiKey: 'sk-moonshot-secret',
  openrouterApiKey: 'sk-openrouter-secret',
} as const

test('settings redaction removes every configured API key from the wire value', () => {
  const input = {
    ...secrets,
    baseUrl: 'https://gateway.example/',
    deepseekBaseUrl: 'https://api.deepseek.com',
    cacheSeconds: 120,
  }
  const redacted = redactSecrets(Config as never, input)
  const value = redacted.value as Record<string, unknown>
  const wire = JSON.stringify(redacted.value)

  for (const [field, secret] of Object.entries(secrets)) {
    assert.equal(Object.hasOwn(value, field), false, `${field} must not reach the browser`)
    assert.equal(wire.includes(secret), false, `${field} value must not reach the browser`)
  }
  assert.equal(value.baseUrl, input.baseUrl)
  assert.ok(redacted.secrets.some(entry => entry.path.join('.') === 'apiKey' && entry.set))
})
