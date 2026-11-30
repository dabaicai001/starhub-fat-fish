/**
 * Render the panel with fake readings and take a screenshot.
 *
 * Usage: node scripts/preview.mjs [--width 1280] [--height 900] [--out preview.png]
 *
 * Development only: nothing here ships in the plugin bundle.
 */
import { build } from 'esbuild'
import { execFileSync } from 'node:child_process'
import { mkdir, writeFile } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import { resolve } from 'node:path'

const args = process.argv.slice(2)
const option = (name, fallback) => {
  const index = args.indexOf(`--${name}`)
  return index === -1 ? fallback : args[index + 1]
}
const width = Number(option('width', '1280'))
const height = Number(option('height', '900'))
const single = args.includes('--single')
const out = resolve(option('out', 'preview.png'))
const htmlPath = resolve('.preview/preview.html')

const result = await build({
  entryPoints: ['scripts/preview-entry.tsx'],
  bundle: true,
  write: false,
  outdir: '.preview',
  format: 'iife',
  platform: 'browser',
  target: 'es2022',
  loader: { '.module.css': 'local-css' },
  define: { 'process.env.NODE_ENV': '"production"' },
})

const js = result.outputFiles.find(file => file.path.endsWith('.js'))?.text ?? ''
const css = result.outputFiles.find(file => file.path.endsWith('.css'))?.text ?? ''

const html = `<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<title>Fat Fish preview</title>
<style>
  :root { color-scheme: light; }
  * { box-sizing: border-box; }
  body {
    margin: 0;
    padding: 0;
    background:
      radial-gradient(1200px 600px at 8% -10%, #dff3fb 0%, transparent 60%),
      #eef3f8;
    font-family: "Segoe UI", "Microsoft YaHei", system-ui, sans-serif;
  }
  .previewGrid {
    display: grid;
    grid-template-columns: ${single ? '1fr' : 'repeat(auto-fit, minmax(360px, 1fr))'};
    gap: 8px;
    padding: 10px;
    align-items: start;
  }
  .pane { min-inline-size: 0; }
${css}
</style>
</head>
<body>
<div id="root"></div>
<script>${js.replace(/<\/script>/gu, '<\\/script>')}</script>
</body>
</html>`

await mkdir(resolve('.preview'), { recursive: true })
await writeFile(htmlPath, html)

const candidates = [
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
]
const browser = candidates.find(candidate => existsSync(candidate))
if (browser === undefined) throw new Error('No Chrome or Edge installation found for the screenshot.')

execFileSync(browser, [
  '--headless=new',
  '--disable-gpu',
  '--hide-scrollbars',
  '--force-device-scale-factor=1',
  `--window-size=${width},${height}`,
  `--screenshot=${out}`,
  `file:///${htmlPath.replace(/\\/gu, '/')}`,
], { stdio: 'inherit' })

console.log(`preview -> ${htmlPath}`)
console.log(`screenshot -> ${out}`)
