#!/usr/bin/env node
/**
 * Browser performance and accessibility smoke test for a built portfolio preview.
 *
 * Starts no server and never installs dependencies. Start `npm run preview` first.
 * Example:
 *   PLAYWRIGHT_MODULE=%TEMP%\\portfolio-smoke-tools\\node_modules\\playwright-core\\index.mjs \
 *   PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH="%ProgramFiles%\\Google\\Chrome\\Application\\chrome.exe" \
 *   node scripts/check-portfolio-browser.mjs --url http://127.0.0.1:4173
 */
import assert from 'node:assert/strict'
import { mkdir, readdir, writeFile, access } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { homedir, tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

const require = createRequire(import.meta.url)
const argv = process.argv.slice(2)
const option = (name, fallback) => argv.includes(name) ? argv[argv.indexOf(name) + 1] : fallback
const baseUrl = option('--url', 'http://127.0.0.1:4173').replace(/\/$/, '')
const output = resolve(option('--output', join(tmpdir(), 'portfolio-browser-smoke')))
const coldVisits = Number(option('--cold-visits', '5'))
const exists = (path) => access(path).then(() => true, () => false)
const list = (path) => readdir(path).catch(() => [])

async function loadPlaywright() {
  const candidates = [process.env.PLAYWRIGHT_MODULE].filter(Boolean)
  for (const pkg of ['playwright', 'playwright-core', '@playwright/test']) {
    try { candidates.push(require.resolve(pkg)) } catch { /* Look in npm cache. */ }
  }
  for (const cache of [process.env.npm_config_cache, process.env.LOCALAPPDATA && join(process.env.LOCALAPPDATA, 'npm-cache'), join(homedir(), '.npm')].filter(Boolean)) {
    for (const entry of await list(join(cache, '_npx')))
      for (const pkg of ['playwright', 'playwright-core']) candidates.push(join(cache, '_npx', entry, 'node_modules', pkg, 'index.mjs'))
  }
  for (let candidate of candidates) {
    if (await exists(join(candidate, 'index.mjs'))) candidate = join(candidate, 'index.mjs')
    if (!await exists(candidate)) continue
    const module = await import(pathToFileURL(resolve(candidate)).href)
    if (module.chromium) return module
  }
  throw new Error('No local Playwright found. Set PLAYWRIGHT_MODULE to an existing package index.mjs.')
}

const median = (values) => {
  const sorted = values.filter(Number.isFinite).sort((a, b) => a - b)
  if (!sorted.length) return null
  const middle = Math.floor(sorted.length / 2)
  return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2
}
const mobile = { viewport: { width: 390, height: 844 }, screen: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 }
const desktop = { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 }
const webglAsset = /(?:\/(?:voyage|webgl|model)-[^/]+\.js|\.dat)(?:[?#]|$)/i
const profile = { latency: 150, downloadThroughput: 1_600_000 / 8, uploadThroughput: 750_000 / 8, offline: false }
async function throttle(context, page) {
  const cdp = await context.newCDPSession(page)
  await cdp.send('Network.enable')
  await cdp.send('Network.emulateNetworkConditions', profile)
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 })
}
assert.ok(Number.isInteger(coldVisits) && coldVisits > 0)
const baseline = argv.includes('--baseline')

const { chromium } = await loadPlaywright()
const browser = await chromium.launch({
  executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH || chromium.executablePath(),
  headless: true,
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
})
await mkdir(output, { recursive: true })
const report = { baseUrl, baseline, profile: { ...profile, cpuSlowdown: 4 }, startedAt: new Date().toISOString(), coldVisits, routes: {}, checks: [], limitations: [] }

async function routeMetrics(route) {
  const runs = []
  for (let visit = 1; visit <= coldVisits; visit++) {
    const context = await browser.newContext(mobile)
    const page = await context.newPage()
    await throttle(context, page)
    await page.addInitScript(() => {
      const observations = window.vitals = { lcp: null, cls: null }
      let first = -Infinity, last = -Infinity, value = 0
      for (const type of ['largest-contentful-paint', 'layout-shift']) {
        if (!PerformanceObserver.supportedEntryTypes.includes(type)) continue
        if (type === 'layout-shift') observations.cls = 0
        const observer = new PerformanceObserver(list => {
          for (const entry of list.getEntries()) {
            if (type === 'largest-contentful-paint') observations.lcp = entry.startTime
            else if (!entry.hadRecentInput) {
              if (entry.startTime - first >= 5000 || entry.startTime - last >= 1000) { first = entry.startTime; value = 0 }
              last = entry.startTime; value += entry.value
              observations.cls = Math.max(observations.cls, value)
            }
          }
        })
        observer.observe({ type, buffered: true })
      }
    })
    const webgl = []
    page.on('request', (request) => { if (webglAsset.test(request.url())) webgl.push({ url: request.url(), at: Date.now() }) })
    const started = Date.now()
    await page.goto(baseUrl + route, { waitUntil: 'domcontentloaded', timeout: 45000 })
    await page.waitForTimeout(3500)
    await page.waitForFunction(() => window.vitals.lcp !== null)
    const metrics = await page.evaluate(() => window.vitals)
    assert.ok(Number.isFinite(metrics.cls))
    runs.push({ visit, lcpMs: metrics.lcp, cls: metrics.cls, webglRequests: webgl.map(({ url, at }) => ({ url, delayMs: at - started })) })
    await context.close()
  }
  const context = await browser.newContext(mobile)
  const page = await context.newPage()
  await throttle(context, page)
  await page.goto(baseUrl + route, { waitUntil: 'networkidle', timeout: 45000 })
  const warmStarted = Date.now()
  await page.reload({ waitUntil: 'networkidle', timeout: 45000 })
  const warmMs = Date.now() - warmStarted
  await context.close()
  return { cold: runs, median: { lcpMs: median(runs.map((run) => run.lcpMs)), cls: median(runs.map((run) => run.cls)), webglDelayMs: median(runs.flatMap((run) => run.webglRequests.map((request) => request.delayMs))) }, warmReloadMs: warmMs }
}

async function check(name, fn) {
  try { await fn(); report.checks.push({ name, outcome: 'PASS' }); console.log('PASS', name) }
  catch (error) { report.checks.push({ name, outcome: 'FAIL', message: error.message }); console.error('FAIL', name, error.message) }
}

try {
  const routes = ['/']
  const study = !baseline
  if (study) routes.push('/projects/megis/')
  for (const route of routes) report.routes[route] = await routeMetrics(route)

  await check('mobile keyboard navigation', async () => {
    const context = await browser.newContext(mobile); const page = await context.newPage()
    await page.goto(baseUrl, { waitUntil: 'domcontentloaded' })
    const opener = page.locator('button[aria-controls="navigation-drawer"]').and(page.getByRole('button', { name: 'Open navigation', exact: true }))
    await opener.focus(); await page.keyboard.press('Enter')
    await page.waitForFunction(() => document.querySelector('#navigation-drawer')?.matches(':modal'))
    await page.keyboard.press('Escape')
    assert.equal(await opener.evaluate((node) => node === document.activeElement), true)
    await context.close()
  })
  await check('desktop keyboard navigation', async () => {
    const context = await browser.newContext(desktop); const page = await context.newPage()
    await page.goto(baseUrl, { waitUntil: 'domcontentloaded' })
    const opener = page.locator('button[aria-controls="navigation-drawer"]').and(page.getByRole('button', { name: 'Open navigation', exact: true }))
    await opener.focus(); await page.keyboard.press('Enter')
    await page.waitForFunction(() => document.querySelector('#navigation-drawer')?.matches(':modal'))
    await page.keyboard.press('Escape'); await context.close()
  })
  if (study) await check('no-JS direct project journey and history', async () => {
    const context = await browser.newContext({ ...mobile, javaScriptEnabled: false }); const page = await context.newPage()
    await page.goto(baseUrl, { waitUntil: 'domcontentloaded' })
    await page.locator('a[href="/projects/megis/"]').first().click()
    assert.match(await page.locator('h1').innerText(), /megis/i)
    assert.match(new URL(page.url()).pathname, /\/projects\/megis\/?$/)
    await page.goBack(); assert.equal(new URL(page.url()).pathname, '/')
    await context.close()
  })
  if (study) await check('mEgis study readable at 320px', async () => {
    const context = await browser.newContext({ viewport: { width: 320, height: 640 }, isMobile: true, hasTouch: true }); const page = await context.newPage()
    await page.goto(baseUrl + '/projects/megis/', { waitUntil: 'networkidle', timeout: 45000 })
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1), false)
    assert.ok(await page.locator('main').innerText())
    await context.close()
  })
} finally {
  report.finishedAt = new Date().toISOString()
  report.limitations.push('LCP and CLS are browser performance-entry observations from local preview, not field Core Web Vitals.')
  report.limitations.push('SwiftShader is used for headless WebGL, so graphics timing is not representative of physical mobile GPUs.')
  await writeFile(join(output, 'report.json'), JSON.stringify(report, null, 2))
  await browser.close()
}
assert.ok(report.checks.every((result) => result.outcome === 'PASS'), 'Browser journey smoke failed')
console.log(JSON.stringify({ routes: Object.fromEntries(Object.entries(report.routes).map(([route, result]) => [route, { median: result.median, warmReloadMs: result.warmReloadMs }])), report: join(output, 'report.json') }, null, 2))
