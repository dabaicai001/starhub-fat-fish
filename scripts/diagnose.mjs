/**
 * Diagnose the "works once, then dies after restart" report.
 *
 * Copies the real credential store into a throwaway DSH_HOME (so the source can
 * resolve the same keys the user has), installs the packed plugin, boots the
 * official host, and prints what `sources` reports after a few seconds.
 */
import { spawn, spawnSync } from 'node:child_process'
import { copyFile, mkdtemp, readFile, realpath, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { setTimeout as delay } from 'node:timers/promises'
import { fileURLToPath } from 'node:url'

const archive = process.argv[2]
if (!archive) throw new Error('Usage: node scripts/diagnose.mjs <tarball>')
const cli = fileURLToPath(new URL('../node_modules/@deepseek-ai/dsh/lib/bin.js', import.meta.url))
const home = await mkdtemp(join(await realpath(tmpdir()), 'fatfish-diag-'))
const env = { ...process.env, DSH_HOME: home, DSH_TELEMETRY_DISABLED: '1' }

// Mirror the user's credential store so resolution behaves like their machine.
const credentials = join(process.env.USERPROFILE ?? '', '.dsh', '.credentials.yaml')
await copyFile(credentials, join(home, '.credentials.yaml'))

const install = spawnSync(process.execPath, [cli, 'plugin', '--profile', 'web', 'add', resolve(archive)], {
  cwd: home, env, stdio: 'ignore', windowsHide: true, timeout: 120_000,
})
console.log('install status', install.status)

const child = spawn(process.execPath, [cli, 'web', '--no-open', '--host', '127.0.0.1', '--port', '0'], {
  cwd: home, env, stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true,
})
let output = ''
for (const stream of [child.stdout, child.stderr]) stream.on('data', (chunk) => { output += chunk })
const closed = new Promise(resolve => child.once('close', resolve))

let loginUrl
const deadline = Date.now() + 60_000
while (Date.now() < deadline && child.exitCode === null && !loginUrl) {
  loginUrl = output.match(/http:\/\/127\.0\.0\.1:\d+\/\?token=[a-zA-Z0-9_-]+/u)?.[0]
  if (!loginUrl) await delay(200)
}
if (!loginUrl) throw new Error('DSH did not start')
const origin = new URL(loginUrl).origin
const login = await fetch(loginUrl, { redirect: 'manual' })
const cookie = login.headers.get('set-cookie')?.split(';')[0]

async function call(fields) {
  const response = await fetch(`${origin}/api/${fields.path}`, {
    method: 'POST', headers: { cookie, 'content-type': 'application/json' },
    body: JSON.stringify({ type: 'client-request', rpcId: crypto.randomUUID(), method: fields.method, payload: fields.payload ?? {} }),
  })
  const body = await response.json().catch(() => undefined)
  return { status: response.status, result: body?.result }
}

for (const wait of [0, 2_000, 5_000, 10_000]) {
  if (wait > 0) await delay(wait === 2_000 ? 2_000 : 3_000)
  const sources = await call({ path: 'starhub-fat-fish/sources', method: 'starhub-fat-fish/sources' })
  const rows = sources.result?.value?.sources ?? []
  console.log(`t+${wait}ms`, JSON.stringify(rows.map(row => ({ id: row.id, ready: row.ready, keySource: row.keySource }))))
}

const balances = await call({ path: 'starhub-fat-fish/balances', method: 'starhub-fat-fish/balances', payload: { force: true } })
console.log('balances:', JSON.stringify(balances.result?.value?.balances?.map(b => ({ id: b.sourceId, meters: b.meters.length })) ?? balances.result))

child.kill()
await closed
await rm(home, { recursive: true, force: true, maxRetries: 3 })

console.log('--- host output tail ---')
console.log(output.replace(/([?&]token=)[a-zA-Z0-9_-]+/gu, '$1[redacted]').slice(-1200))
