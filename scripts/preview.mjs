/**
 * Render the sidebar widget with fake readings and take a screenshot.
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
  loader: { '.module.css': 'local-css', '.webp': 'dataurl', '.png': 'dataurl' },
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
    background:
      radial-gradient(1100px 520px at 6% -8%, #e2f3fc 0%, transparent 58%),
      #eef2f7;
    font-family: "Segoe UI", "Microsoft YaHei", system-ui, sans-serif;
  }
  .previewGrid {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(286px, 1fr));
    gap: 16px;
    padding: 16px;
    align-items: start;
  }
  .pane h4 {
    margin: 0 0 7px;
    font-size: 11.5px;
    font-weight: 650;
    color: #5a6b80;
    letter-spacing: 0.02em;
  }
  .sidebar {
    display: flex;
    flex-direction: column;
    justify-content: flex-end;
    inline-size: 232px;
    min-block-size: 132px;
    padding: 8px;
    border: 1px solid #e0e9f4;
    border-radius: 14px;
    background: #ffffff;
    box-shadow: 0 12px 30px -26px #1d3d63;
  }
  .sidebar .filler { flex: 1; }
  .foot {
    padding: 4px;
    border: 1px dashed #dbe6f3;
    border-radius: 10px;
  }
  .foot.rail {
    inline-size: 56px;
    align-self: flex-start;
  }
${css}
</style>
</head>
<body>
<div id="root"></div>
<script>${js.replace(/<\/script>/gu, '<\\/script>')}</script>
<script>
  setTimeout(() => {
    document.querySelectorAll('[data-preview-open] button').forEach(button => button.click())
  }, 120)
</script>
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
  '--virtual-time-budget=2500',
  `--window-size=${width},${height}`,
  `--screenshot=${out}`,
  `file:///${htmlPath.replace(/\\/gu, '/')}`,
], { stdio: 'inherit' })

console.log(`preview -> ${htmlPath}`)
console.log(`screenshot -> ${out}`)
