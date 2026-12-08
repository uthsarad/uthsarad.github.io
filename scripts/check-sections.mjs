#!/usr/bin/env node
/** Section-first acceptance checks. Start a built preview separately, then run
 * node scripts/check-sections.mjs --url http://127.0.0.1:4173
 * Optional --output directory, --headed, --only desktop,mobile,narrow,reduced-motion,no-js,routes,contact-contrast,contact-actions,fallback-mobile,fallback-desktop,fallback-wide,about-dive,about-reduced,about-off,about-no-js.
 * Uses existing Playwright/browser caches only. No installs or server startup.
 * Heavy WebGL rendering and context-loss checks remain in check-space-trip.mjs.
 */
import assert from 'node:assert/strict'
import { access, mkdir, readdir, writeFile } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { homedir, tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { createHash } from 'node:crypto'
import { loadContentContract, lifecycleLabels, statusOptions, matchingItems } from './content-contract.mjs'

const require = createRequire(import.meta.url)
const argv = process.argv.slice(2)
const option = (name, fallback) => {
  const index = argv.indexOf(name)
  return index === -1 ? fallback : argv[index + 1]
}
const baseURL = option('--url', process.env.SECTIONS_URL ?? 'http://127.0.0.1:4173')
const output = resolve(option('--output', process.env.SECTIONS_OUTPUT ?? join(tmpdir(), 'portfolio-sections')))
const only = new Set(option('--only', '').split(',').filter(Boolean))
const sections = ['hero', 'interests', 'projects', 'coursework', 'about', 'contact']
const exists = async (path) => access(path).then(() => true, () => false)
const list = async (path) => readdir(path).catch(() => [])

// Keep these fallbacks aligned with check-space-trip.mjs. No package installation.
async function findPlaywright() {
  const candidates = []
  if (process.env.PLAYWRIGHT_MODULE) candidates.push(process.env.PLAYWRIGHT_MODULE)
  for (const name of ['playwright', 'playwright-core', '@playwright/test']) {
    try { candidates.push(require.resolve(name)) } catch { /* Try known caches next. */ }
  }
  const caches = [
    process.env.npm_config_cache,
    process.env.LOCALAPPDATA && join(process.env.LOCALAPPDATA, 'npm-cache'),
    join(homedir(), '.npm'),
  ].filter(Boolean)
  for (const cache of caches) {
    for (const entry of await list(join(cache, '_npx'))) {
      for (const name of ['playwright', 'playwright-core']) {
        candidates.push(join(cache, '_npx', entry, 'node_modules', name))
        candidates.push(join(cache, '_npx', entry, 'node_modules', name, 'index.mjs'))
      }
    }
  }
  for (let path of candidates) {
    if (await exists(join(path, 'index.mjs'))) path = join(path, 'index.mjs')
    if (!(await exists(path))) continue
    const module = await import(pathToFileURL(resolve(path)).href)
    if (module.chromium) return { ...module, modulePath: resolve(path) }
  }
  throw new Error('No existing Playwright installation found. Set PLAYWRIGHT_MODULE to its index.mjs.')
}
async function findChromium(chromium) {
  const candidates = [process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH, chromium.executablePath()].filter(Boolean)
  const cache = process.env.PLAYWRIGHT_BROWSERS_PATH ?? (process.env.LOCALAPPDATA
    ? join(process.env.LOCALAPPDATA, 'ms-playwright')
    : join(homedir(), '.cache', 'ms-playwright'))
  const versions = (await list(cache))
    .filter((name) => /^chromium-\d+$/.test(name))
    .sort((a, b) => Number(b.split('-')[1]) - Number(a.split('-')[1]))
  for (const version of versions) {
    candidates.push(join(cache, version, 'chrome-win64', 'chrome.exe'))
    candidates.push(join(cache, version, 'chrome-linux', 'chrome'))
    candidates.push(join(cache, version, 'chrome-linux64', 'chrome'))
  }
  const present = await Promise.all(candidates.map(exists))
  const found = candidates.find((_, index) => present[index])
  assert.ok(found, 'No installed Chromium found. Set PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH.')
  return found
}

function instrument() {
  window.__sections = { phases: [], canvas: null, scrollCalls: [] }
  const originalScroll = Element.prototype.scrollIntoView
  Element.prototype.scrollIntoView = function (options) {
    window.__sections.scrollCalls.push({ id: this.id, behavior: options?.behavior ?? null })
    return originalScroll.call(this, options)
  }
  const observe = () => {
    if (!document.documentElement) return false
    new MutationObserver((records) => {
      records.forEach((record, index) => window.__sections.phases.push(
        records[index + 1]?.oldValue ?? document.documentElement.getAttribute('data-transit'),
      ))
    }).observe(document.documentElement, { attributes: true, attributeOldValue: true, attributeFilter: ['data-transit'] })
    return true
  }
  if (!observe()) {
    const observer = new MutationObserver(() => { if (observe()) observer.disconnect() })
    observer.observe(document, { childList: true, subtree: true })
  }
}
const report = { startedAt: new Date().toISOString(), baseURL, output, tests: [], screenshots: [], assumptions: [
  'Native dialog #navigation-drawer, nav #primary-navigation and exact Open navigation / Close navigation names.',
  'Category group Filter projects by category. Status group or select Filter projects by (lifecycle )?status.',
  'Lifecycle badges .project-lifecycle.is-ongoing/completed/unknown, confirmed by Showcase worker.',
  'Backdrop dismissal tested outside dialog bounding box. Native modal inertness checked by rejecting background focus.',
] }
await mkdir(output, { recursive: true })
let browser
let content
let activeResult
async function shot(page, name) {
  const path = join(output, `${name}.png`)
  await page.screenshot({ path, fullPage: true, timeout: 15000, animations: 'disabled' })
  report.screenshots.push(path)
}
async function heroShot(page, name) {
  await page.waitForFunction(() => {
    const canvas = document.querySelector('.black-hole canvas')
    return document.querySelector('.black-hole')?.dataset.ready === 'true' && canvas && Number(getComputedStyle(canvas).opacity) >= 0.99
  }, null, { timeout: 45000 })
  // Sample a composited screenshot of the fixed .black-hole frame rather than the
  // inner canvas whose parent .black-hole__visual continuously sways via requestAnimationFrame.
  // Reading the WebGL drawing buffer directly can see a cleared frame instead.
  const buffer = await page.locator('.black-hole').screenshot({ timeout: 15000, animations: 'disabled' })
  const stats = await page.evaluate(async (data) => {
    const response = await fetch('data:image/png;base64,' + data)
    const bitmap = await createImageBitmap(await response.blob())
    const surface = new OffscreenCanvas(bitmap.width, bitmap.height)
    const context = surface.getContext('2d')
    context.drawImage(bitmap, 0, 0)
    const pixels = context.getImageData(0, 0, bitmap.width, bitmap.height).data
    let blueDominant = 0, warmDominant = 0, bright = 0, maxLuma = 0
    for (let index = 0; index < pixels.length; index += 4) {
      const r = pixels[index], g = pixels[index + 1], b = pixels[index + 2]
      const luma = 0.2126 * r + 0.7152 * g + 0.0722 * b
      maxLuma = Math.max(maxLuma, luma)
      if (luma > 20) bright++
      if (b > r + 24 && b > 60) blueDominant++
      if (r > b + 24 && r > 60) warmDominant++
    }
    return { width: bitmap.width, height: bitmap.height, total: bitmap.width * bitmap.height, blueDominant, warmDominant, bright, maxLuma }
  }, buffer.toString('base64'))
  activeResult.heroCanvas = stats
  assert.ok(stats.maxLuma > 24, `Hero canvas must not be all black: ${JSON.stringify(stats)}`)
  assert.ok(stats.blueDominant >= 500 && stats.warmDominant === 0, `Hero canvas must show a blue-palette disc: ${JSON.stringify(stats)}`)
  await cleanLayout(page)
  await shot(page, `${name}-hero`)
  const path = join(output, `${name}-hero-viewport.png`)
  await page.screenshot({ path, fullPage: false, timeout: 15000, animations: 'disabled' })
  report.screenshots.push(path)
  activeResult.heroViewport = page.viewportSize()
}
async function cleanLayout(page) {
  const result = await page.evaluate(() => {
    const ids = [...document.querySelectorAll('[id]')].map((node) => node.id)
    return { duplicate: ids.filter((id, index) => ids.indexOf(id) !== index), overflow: document.documentElement.scrollWidth - innerWidth }
  })
  activeResult.layouts.push({ url: page.url(), ...result })
  assert.deepEqual(result.duplicate, [], 'Duplicate document IDs')
  assert.ok(result.overflow <= 1, `Horizontal overflow: ${result.overflow}px`)
}
async function checkContactContrast(page) {
  for (const width of [1440, 390, 320]) {
    await page.setViewportSize({ width, height: 900 })
    for (const route of ['/#contact', '/contact/']) {
      await page.goto(baseURL + route)
      await page.locator('#contact-title').scrollIntoViewIfNeeded()
      await page.mouse.move(0, 0)
      await cleanLayout(page)
      // Replace the moving scene with its brightest possible frame. Hide only the
      // measured foreground so Chromium paints the actual CSS backing for sampling.
      const selector = '#contact :is(#contact-title, .section-index, .contact-description, .email-link, .social-links a, .button, .resume-note)'
      await page.addStyleTag({ content: `
        .ambient-background { background: white; }
        .black-hole { display: none; }
        /* Remove the glyphs but preserve the paint beneath them, including button fills. */
        ${selector} { -webkit-text-fill-color: transparent; text-shadow: none; }
        #contact .shiny-text { background: none; }
        #contact svg { visibility: hidden; }
      ` })
      const screenshot = await page.screenshot({ scale: 'css' })
      const email = page.locator('#contact .email-link')
      const emailColor = await email.evaluate((node) => getComputedStyle(node).color)
      const sampleScrollY = await page.evaluate(() => scrollY)
      await email.hover()
      await email.focus()
      await page.keyboard.press('Tab')
      await page.keyboard.press('Tab')
      const copy = page.getByRole('button', { name: 'Copy email', exact: true })
      assert.equal(await copy.evaluate((node) => node.matches(':focus-visible')), true, 'Copy email should show keyboard focus')
      assert.equal(await page.evaluate(() => scrollY), sampleScrollY, 'Contact image and sampled elements must remain aligned')
      const result = await page.evaluate(async ({ image, selector, emailColor }) => {
        const bitmap = await createImageBitmap(await (await fetch(`data:image/png;base64,${image}`)).blob())
        const context = new OffscreenCanvas(bitmap.width, bitmap.height).getContext('2d')
        context.drawImage(bitmap, 0, 0)
        const luminance = ([r, g, b]) => [r, g, b].map((value) => {
          const s = value / 255
          return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4
        }).reduce((sum, channel, i) => sum + channel * [0.2126, 0.7152, 0.0722][i], 0)
        const ratio = (a, b) => (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05)
        function minContrast(rect, color) {
          const x = Math.floor(rect.left), y = Math.floor(rect.top)
          if (x < 0 || y < 0 || rect.right > bitmap.width || rect.bottom > bitmap.height) {
            throw new Error(`Contact sample outside screenshot: ${JSON.stringify(rect)}`)
          }
          const { data } = context.getImageData(x, y, Math.ceil(rect.right) - x, Math.ceil(rect.bottom) - y)
          const foreground = luminance(color.match(/[\d.]+/g).map(Number))
          let min = Infinity
          for (let i = 0; i < data.length; i += 4) {
            min = Math.min(min, ratio(foreground, luminance(data.subarray(i, i + 3))))
          }
          return min
        }
        const samples = [...document.querySelectorAll(selector)].map((node) => {
          const range = document.createRange()
          range.selectNodeContents(node)
          const rect = range.getBoundingClientRect()
          const style = getComputedStyle(node)
          const hovered = minContrast(rect, style.color)
          const min = node.matches('.email-link') ? Math.min(hovered, minContrast(rect, emailColor)) : hovered
          return { text: node.innerText.trim(), min }
        })
        // Compare the focused outline with the pixels underneath it in the
        // unfocused screenshot. Sample the flat portion of the outline on each edge.
        const focused = document.activeElement
        const rect = focused.getBoundingClientRect()
        const outline = getComputedStyle(focused)
        const offset = parseFloat(outline.outlineOffset)
        const thickness = parseFloat(outline.outlineWidth)
        const gap = offset + thickness
        const focusMin = outline.outlineStyle === 'solid' && thickness >= 2 ? Math.min(...[
          { left: rect.left + 12, right: rect.right - 12, top: rect.top - gap, bottom: rect.top - offset },
          { left: rect.left + 12, right: rect.right - 12, top: rect.bottom + offset, bottom: rect.bottom + gap },
          { left: rect.left - gap, right: rect.left - offset, top: rect.top + 12, bottom: rect.bottom - 12 },
          { left: rect.right + offset, right: rect.right + gap, top: rect.top + 12, bottom: rect.bottom - 12 },
        ].map((area) => minContrast(area, outline.outlineColor))) : 0
        const headingY = Math.round(document.querySelector('#contact-title').getBoundingClientRect().top + 8)
        return { samples, focusMin, sceneLuminance: luminance(context.getImageData(innerWidth - 30, headingY, 1, 1).data) }
      }, { image: screenshot.toString('base64'), selector, emailColor })
      assert.ok(result.samples.length >= 8, `${width}px ${route}: missing contact copy or action label`)
      for (const { text, min } of result.samples) assert.ok(min >= 4.5, `${width}px ${route}: ${text} contrast is ${min.toFixed(2)}:1`)
      assert.ok(result.focusMin >= 3, `${width}px ${route}: keyboard focus contrast is ${result.focusMin.toFixed(2)}:1`)
      if (width === 1440) assert.ok(result.sceneLuminance > 0.8, `${route}: scene outside the contact copy has luminance ${result.sceneLuminance.toFixed(2)}`)
      activeResult.checks.contrast ??= []
      activeResult.checks.contrast.push({ width, route, ...result })
    }
  }
}
async function checkContactActions(page) {
  await page.addInitScript(() => {
    window.copyAttempt = { calls: 0 }
    Object.defineProperty(navigator, 'clipboard', { value: {
      writeText: (text) => {
        window.copyAttempt.calls++
        window.copyAttempt.text = text
        return new Promise((resolve, reject) => {
          window.copyAttempt.finish = (ok) => ok ? resolve() : reject(new Error('Clipboard denied'))
        })
      },
    } })
  })
  for (const [width, route] of [[320, '/#contact'], [390, '/contact/'], [1440, '/#contact']]) {
    await page.setViewportSize({ width, height: 900 })
    await page.goto(baseURL + route)
    const contact = page.locator('#contact')
    const copy = contact.locator('.copy-control button')
    const email = contact.locator('.email-link')
    const address = (await email.getAttribute('href')).replace('mailto:', '')
    const positions = () => contact.locator('.button-row .button').evaluateAll((buttons) =>
      buttons.map(({ offsetLeft, offsetTop, offsetWidth }) => ({ offsetLeft, offsetTop, offsetWidth })))
    const idle = await positions()
    await email.focus()
    await page.keyboard.press('Tab') // Email me
    await page.keyboard.press('Tab') // Copy email
    await page.keyboard.press('Enter')
    assert.equal(await copy.getAttribute('aria-disabled'), 'true', 'Pending copy should be announced without blurring the button')
    assert.ok(await copy.evaluate((node) => node === document.activeElement))
    assert.deepEqual(await positions(), idle, 'Pending copy moved an action')
    await page.keyboard.press('Enter')
    assert.equal(await page.evaluate(() => window.copyAttempt.calls), 1, 'Duplicate clipboard write during a pending copy')
    assert.equal(await page.evaluate(() => window.copyAttempt.text), address)
    await page.evaluate(() => window.copyAttempt.finish(true))
    await contact.getByRole('button', { name: 'Email copied', exact: true }).waitFor()
    assert.deepEqual(await positions(), idle, 'Copy confirmation moved an action')
    assert.ok(await copy.evaluate((node) => node === document.activeElement && !node.hasAttribute('aria-disabled')))
    await page.keyboard.press('Enter')
    await page.evaluate(() => window.copyAttempt.finish(false))
    const message = contact.getByRole('status')
    await message.waitFor()
    assert.match(await message.innerText(), /Select the address above/)
    assert.ok(await copy.evaluate((node) => node === document.activeElement))
    await cleanLayout(page)
  }
}
async function checkFallbackQuality(page, name, imageWidth, maxBytes) {
  const requests = []
  page.on('request', (request) => {
    if (new URL(request.url()).pathname.includes('/black-hole/preview-blue')) requests.push(request.url())
  })
  const responsePromise = page.waitForResponse((response) => response.url().endsWith(`/black-hole/preview-blue-${imageWidth}.webp`))
  await page.goto(`${baseURL}/contact/`)
  const response = await responsePromise
  assert.ok(response.ok(), 'Responsive still failed to load')
  const bytes = (await response.body()).length
  assert.ok(bytes <= maxBytes, `${name}: fallback exceeds ${maxBytes} bytes (${bytes})`)
  const state = await page.locator('.black-hole__fallback').evaluate(async (img) => {
    await img.decode()
    return { selected: img.currentSrc, sceneWidth: img.clientWidth, ready: img.closest('.black-hole').dataset.ready }
  })
  assert.equal(state.selected, response.url())
  assert.deepEqual(requests, [state.selected], 'Initial load should fetch only the selected still')
  assert.ok(state.sceneWidth <= imageWidth, `${name}: scene upscales the fallback at DPR 1`)
  assert.equal(state.ready, 'false', 'Static fallback check must not use the GPU scene')
  assert.equal(await page.getByRole('button', { name: 'Copy email', exact: true }).count(), 0)
  assert.equal(await page.getByRole('switch', { name: 'Visual animations', exact: true }).count(), 0)
  assert.ok(await page.locator('#contact a.button-primary[href^="mailto:"]').isVisible())
  if (content.resume.available) assert.ok(await page.locator('#contact a[download]').isVisible())
  activeResult.checks.fallback = { ...state, bytes }
  await cleanLayout(page)
  const path = join(output, `${name}.png`)
  await page.screenshot({ path, animations: 'disabled' })
  report.screenshots.push(path)
}
async function settledSection(page, id, focus = true) {
  const timeout = 15000
  const deadline = Date.now() + timeout
  let previousY = NaN
  let stableSince = Date.now()
  let state
  // waitForFunction's page-side polling does not run with javaScriptEnabled:false.
  // Evaluate the actual DOM from Node instead, retaining the same expectations.
  while (Date.now() < deadline) {
    state = await page.evaluate((id) => {
      const target = document.getElementById(id)
      const rect = target?.getBoundingClientRect()
      return {
        hash: location.hash, path: location.pathname,
        focus: document.activeElement?.outerHTML?.slice(0, 180),
        focused: !!target && (document.activeElement === target || target.contains(document.activeElement)),
        scrollY, rect: rect ? { top: rect.top, bottom: rect.bottom } : null, height: innerHeight,
        expectedY: rect ? Math.min(Math.max(0, rect.top + scrollY - (parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 0)), Math.max(0, document.documentElement.scrollHeight - innerHeight)) : null,
      }
    }, id)
    const now = Date.now()
    const ready = state.hash === '#' + id && state.rect && Math.abs(state.scrollY - state.expectedY) <= 2 && state.rect.top < state.height && state.rect.bottom > 0 && (!focus || state.focused)
    if (!ready || Math.abs(previousY - state.scrollY) >= 1 || !Number.isFinite(previousY)) stableSince = now
    previousY = state.scrollY
    if (ready && now - stableSince >= 300) {
      activeResult.sections.push({ id, expectsFocus: focus, stableMs: now - stableSince, ...state })
      return
    }
    await new Promise((resolve) => setTimeout(resolve, Math.min(100, Math.max(0, deadline - now))))
  }
  throw new Error(`Section settling timed out after ${timeout}ms: expected ${id}, focus=${focus}, state=${JSON.stringify(state)}`)
}
async function useStaticScene(page, pauseMotion = false) {
  // Test navigation with the static scene. WebGL has its own acceptance runner.
  await page.addInitScript((paused) => {
    if (navigator.connection) Object.defineProperty(navigator.connection, 'saveData', { value: true })
    if (paused) localStorage.setItem('portfolio:motion-paused', 'true')
  }, pauseMotion)
}
async function checkAboutRecord(page, mode) {
  const scripted = mode !== 'native'
  const animated = mode === 'animated'
  if (scripted) await useStaticScene(page, mode === 'off')
  await page.goto(`${baseURL}/#about`)
  if (scripted) {
    await page.getByRole('button', { name: 'Open navigation', exact: true }).waitFor()
    if (!animated) await page.waitForFunction(() => document.documentElement.dataset.motion === 'off')
    await page.evaluate(() => { window.__sections.canvas = document.querySelector('.black-hole canvas') })
  }
  await settledSection(page, 'about', scripted)
  const entry = page.getByRole('link', { name: 'Read my personal record', exact: true })
  await entry.focus()
  const departureY = await page.evaluate(() => scrollY)
  await page.keyboard.press('Enter')
  if (animated) {
    const ring = page.locator('html[data-transit="ingesting"] .horizon-dive')
    await ring.waitFor({ state: 'attached' })
    assert.equal(await ring.getAttribute('aria-hidden'), 'true')
  }
  await page.waitForURL('**/about/#personal-record')
  await settledSection(page, 'personal-record', scripted)
  assert.equal(new URL(page.url()).pathname, '/about/')
  assert.ok(await page.getByRole('heading', { name: 'Personal record', exact: true }).isVisible())
  await cleanLayout(page)
  if (animated || mode === 'reduced') {
    const path = join(output, `personal-record-${mode}.png`)
    await page.screenshot({ path, animations: 'disabled' })
    report.screenshots.push(path)
  }
  if (scripted) {
    const result = await page.evaluate(() => ({
      phases: window.__sections.phases.filter(Boolean),
      sameCanvas: !!window.__sections.canvas && window.__sections.canvas === document.querySelector('.black-hole canvas'),
      clean: !document.querySelector('main[inert], html[data-transit], html[data-transit-dive], .horizon-dive'),
    }))
    assert.deepEqual(result, { phases: animated ? ['ingesting', 'swapping', 'emerging'] : [], sameCanvas: true, clean: true })
    if (animated) {
      await page.goBack()
      await page.waitForURL('**/#about')
      await page.waitForFunction((y) => document.activeElement?.id === 'about' && Math.abs(scrollY - y) <= 2, departureY)
      await entry.click()
      await page.locator('.horizon-dive').waitFor({ state: 'attached' })
      await page.keyboard.press('Escape')
      await settledSection(page, 'personal-record')
      assert.deepEqual(await page.evaluate(() => window.__sections.phases.slice(-2)), ['ingesting', null], 'Escape should skip straight to the record')
    }
  }
  await page.getByRole('link', { name: 'Back to About on the home page', exact: true }).click()
  await page.waitForURL('**/#about')
  await settledSection(page, 'about', scripted)
}
async function menu(page) {
  const trigger = page.getByRole('button', { name: 'Open navigation', exact: true })
  await trigger.click()
  await page.waitForFunction(() => document.querySelector('#navigation-drawer')?.matches(':modal'))
  return page.locator('#navigation-drawer')
}
async function navigateSection(page, id) {
  const drawer = await menu(page)
  await drawer.locator(`#primary-navigation a[href="/#${id}"]`).click()
  await settledSection(page, id)
  assert.equal(await drawer.evaluate((node) => node.open), false)
}
async function checkReadingTopicRelease(page) {
  const viewport = page.viewportSize()
  const observations = []
  for (const id of ['interest-tab-security', 'interest-tab-data']) {
    await navigateSection(page, 'interests')
    const tab = page.locator('#' + id)
    await tab.click()
    await page.mouse.move(viewport.width - 2, viewport.height - 2)
    const selectedTitle = (await tab.innerText()).trim() + ' | Uthsara Dahanaike'
    await page.waitForFunction((title) => document.title === title, selectedTitle)
    assert.equal(await tab.evaluate((node) => node === document.activeElement), true)
    for (let step = 0; step < 20; step++) {
      await page.mouse.wheel(0, 300)
      await page.waitForTimeout(120)
      if (await page.locator('.ambient-background').getAttribute('data-section') === 'projects') break
    }
    await page.waitForFunction(() => document.querySelector('.ambient-background')?.dataset.section === 'projects')
    await page.waitForFunction((title) => document.title !== title && !['security', 'data'].includes(document.querySelector('.black-hole')?.dataset.scene), selectedTitle)
    assert.equal(await tab.evaluate((node) => node === document.activeElement), true, 'Chapter changes must not move native keyboard focus')
    assert.equal(await tab.getAttribute('aria-selected'), 'true', 'Chapter changes must not change selected interest tab')
    observations.push(await page.evaluate((id) => ({ tab: id, focusedId: document.activeElement?.id, selected: document.getElementById(id)?.getAttribute('aria-selected'), section: document.querySelector('.ambient-background')?.dataset.section, scene: document.querySelector('.black-hole')?.dataset.scene, title: document.title, y: scrollY }), id))
  }
  activeResult.checks.readingTopicRelease = { actualNativeWheel: true, focusPreserved: true, selectionPreserved: true, observations }
}
async function filterStatus(page, label, collection = 'projects') {
  const name = new RegExp(`Filter ${collection} by (lifecycle )?status`, 'i')
  const select = page.getByRole('combobox', { name })
  if (await select.count()) await select.selectOption({ label })
  else await page.getByRole('group', { name }).getByRole('button', { name: label, exact: true }).click()
}
const categories = {
  projects: [{ label: 'All projects', tag: null }, { label: 'Systems', tag: 'systems' }, { label: 'Tools & data', tag: 'tools' }],
  coursework: [{ label: 'All coursework', tag: null }, { label: 'Security', tag: 'security' }, { label: 'Data + AI', tag: 'ai' }, { label: 'Systems', tag: 'systems' }],
}
const expectedCards = (items) => items.map((item) => ({ id: item.id, title: item.title, label: lifecycleLabels[item.lifecycle], states: [`is-${item.lifecycle}`] }))
async function checkCards(page, collection, expected) {
  const actual = await page.locator(`#${collection}-grid article`).evaluateAll((nodes) => nodes.map((node) => {
    const heading = node.querySelector('h3')
    const badge = node.querySelector('.project-lifecycle')
    return { id: heading?.id.replace(/^title-/, ''), title: heading?.textContent.trim(), label: badge?.textContent.trim(), states: [...(badge?.classList ?? [])].filter((value) => /^is-(ongoing|completed|unknown)$/.test(value)) }
  }))
  assert.deepEqual(actual, expectedCards(expected), `${collection} IDs, titles and lifecycle badges must match declared source data`)
  for (const item of expected) {
    const article = page.locator(`#${collection}-grid article`).filter({ has: page.locator(`#title-${item.id}`) })
    assert.equal(await article.count(), 1, `${item.id} needs one readable result card`)
    for (const element of [article, article.locator('h3'), article.locator('.project-lifecycle')]) {
      assert.equal(await element.isVisible(), true, `${item.id} card, title and lifecycle must be visible`)
    }
    assert.equal((await article.locator('h3').innerText()).trim(), item.title, `${item.id} needs a readable result title`)
    assert.equal((await article.locator('.project-lifecycle').innerText()).trim(), lifecycleLabels[item.lifecycle], `${item.id} needs a readable lifecycle badge`)
  }
}
async function selectCategory(page, collection, label) {
  const group = page.getByRole('group', { name: `Filter ${collection} by category`, exact: true })
  // Counts are separate accessible text after the label.
  const buttons = group.getByRole('button').filter({ hasText: label })
  assert.equal(await buttons.count(), 1, `${collection} needs one exact category control for ${label}`)
  const button = buttons.first()
  await button.click()
  assert.equal(await button.getAttribute('aria-pressed'), 'true', `${collection} category must be selected`)
}
async function settledCards(page, collection, expected, categoryLabel, statusLabel) {
  await page.waitForFunction(({ collection, ids, categoryLabel, statusLabel }) => {
    const actual = [...document.querySelectorAll(`#${collection}-grid article h3`)].map((node) => node.id.replace(/^title-/, ''))
    const announcement = document.querySelector(`#${collection} [role="status"]`)?.textContent ?? ''
    return JSON.stringify(actual) === JSON.stringify(ids) && announcement.includes(categoryLabel) && announcement.includes(statusLabel)
  }, { collection, ids: expected.map((item) => item.id), categoryLabel, statusLabel })
  await checkCards(page, collection, expected)
}
async function filterMatrix(page, collection, oppositeExpected, oppositeSelection) {
  const opposite = collection === 'projects' ? 'coursework' : 'projects'
  const observations = []
  for (const category of categories[collection]) {
    await selectCategory(page, collection, category.label)
    for (const [status, label] of Object.entries(statusOptions)) {
      await filterStatus(page, label, collection)
      const expected = matchingItems(content[collection], status, category.tag)
      await settledCards(page, collection, expected, category.label, label)
      assert.equal(await page.getByRole('combobox', { name: new RegExp(`Filter ${collection} by (lifecycle )?status`, 'i') }).inputValue(), status)
      const noun = collection === 'coursework' ? (expected.length === 1 ? 'study' : 'studies') : (expected.length === 1 ? 'project' : 'projects')
      const announcement = await page.locator(`#${collection} [role="status"]`).textContent()
      assert.match(announcement, new RegExp(`^${expected.length}\\s+${noun}\\b`), 'Result count and singular/plural must match')
      if (!expected.length) assert.match(await page.locator(`#${collection}-grid .collection-empty-state`).innerText(), new RegExp(`No ${collection === 'coursework' ? 'coursework' : 'projects'} match`, 'i'))
      await checkCards(page, opposite, oppositeExpected)
      assert.equal(await page.getByRole('combobox', { name: new RegExp(`Filter ${opposite} by (lifecycle )?status`, 'i') }).inputValue(), oppositeSelection.status, 'Opposite lifecycle control changed')
      const oppositeCategory = page.getByRole('group', { name: `Filter ${opposite} by category`, exact: true }).getByRole('button').filter({ hasText: oppositeSelection.category })
      assert.equal(await oppositeCategory.count(), 1)
      assert.equal(await oppositeCategory.getAttribute('aria-pressed'), 'true', 'Opposite category control changed')
      observations.push({ collection, category: category.label, status, ids: expected.map((item) => item.id), count: expected.length, announcement: announcement.trim(), oppositeIds: oppositeExpected.map((item) => item.id) })
    }
    console.log(`JCODE_CHECKPOINT ${JSON.stringify({ message: `${activeResult.name}: ${collection} ${category.label} lifecycle matrix passed` })}`)
  }
  return observations
}
async function checkResumeMarkup(page) {
  const actual = await page.evaluate(() => ({
    links: [...document.querySelectorAll('a[download]')].filter((node) => node.getAttribute('href') === '/resume.pdf').map((node) => ({ href: node.getAttribute('href'), filename: node.getAttribute('download') })),
    buttons: [...document.querySelectorAll('button')].filter((node) => /Download resume/.test(node.textContent)).map((node) => ({ disabled: node.disabled, noteId: node.getAttribute('aria-describedby'), note: document.getElementById(node.getAttribute('aria-describedby'))?.textContent })),
  }))
  const response = await page.context().request.get(new URL(content.resume.href, baseURL).href)
  const bytes = await response.body()
  const signature = bytes.subarray(0, 5).toString() === '%PDF-'
  const servedType = response.headers()['content-type'] ?? ''
  if (content.resume.available) {
    assert.deepEqual(actual.links, Array.from({ length: 3 }, () => ({ href: content.resume.href, filename: content.resume.filename })))
    assert.deepEqual(actual.buttons, [])
    assert.equal(response.status(), 200)
    assert.match(servedType, /^application\/pdf(?:;|$)/i)
    assert.ok(signature, 'Public resume response must be PDF, not a 200 HTML fallback')
    assert.equal(createHash('sha256').update(bytes).digest('hex'), content.resume.sha256, 'Served resume must match the current public and built PDF')
  } else {
    assert.deepEqual(actual.links, [])
    assert.equal(actual.buttons.length, 3)
    assert.equal(new Set(actual.buttons.map((button) => button.noteId)).size, 3)
    for (const button of actual.buttons) {
      assert.equal(button.disabled, true)
      assert.equal(button.note, 'Resume PDF is not available yet.')
    }
    assert.ok([200, 404].includes(response.status()), 'Absent resume must have a normal missing-asset response')
    assert.equal(signature, false, 'Missing source resume must not leave a stale served PDF')
  }
  activeResult.checks.resume = { available: content.resume.available, controls: actual, status: response.status(), servedType, responseHasPdfSignature: signature,
    publicAssetIntegrity: content.resume.available ? { bytes: content.resume.bytes, sha256: content.resume.sha256 } : null,
    nativeDownloadTransferExercised: false, ownerDownloadBlocked: !content.resume.available }
}
async function checkHome(page, name, reducedMotion) {
  await page.goto(baseURL + '/')
  await page.getByRole('button', { name: 'Open navigation', exact: true }).waitFor()
  assert.deepEqual(await page.locator('main > section').evaluateAll((nodes) => nodes.map((node) => node.id)), sections)
  assert.equal(await page.locator('main h1').count(), 1)
  assert.equal(await page.locator('main article').count(), content.projects.length + content.coursework.length)
  for (const id of sections.slice(1)) assert.ok(await page.locator(`#${id} h2`).count(), `${id} needs h2`)
  const anchors = await page.locator('a[href]').evaluateAll((nodes) => nodes.map((node) => ({ href: node.href, target: node.hash && node.origin === location.origin && node.pathname === location.pathname ? !!document.getElementById(decodeURIComponent(node.hash.slice(1))) : true })))
  assert.deepEqual(anchors.filter((anchor) => !anchor.target), [], 'Local anchors need real targets')
  await cleanLayout(page)
  await page.waitForFunction(() => document.querySelector('.black-hole canvas'), null, { timeout: 45000 })
  if (name === 'desktop' || name === 'mobile') await heroShot(page, name)
  await page.evaluate(() => { window.__sections.canvas = document.querySelector('.black-hole canvas'); window.__sections.phases = []; window.__sections.scrollCalls = [] })
  const drawer = await menu(page)
  await page.getByRole('button', { name: 'Close navigation', exact: true }).waitFor()
  assert.equal(await page.evaluate(() => document.querySelector('#navigation-drawer').contains(document.activeElement)), true)
  for (let index = 0; index < 12; index++) {
    await page.keyboard.press('Tab')
    // Chromium may cycle through browser chrome between the last and first
    // modal controls. That makes BODY active, but never a background control.
    assert.equal(await drawer.evaluate((node) => node.contains(document.activeElement) || document.activeElement === document.body), true, 'Tab reached a background control')
  }
  await page.getByRole('button', { name: 'Close navigation', exact: true }).focus()
  await page.locator('main').evaluate((node) => node.focus())
  assert.equal(await drawer.evaluate((node) => node.contains(document.activeElement)), true, 'Background accepted focus while modal')
  await page.keyboard.press('Escape')
  await page.waitForFunction(() => !document.querySelector('#navigation-drawer').open)
  assert.equal(await page.getByRole('button', { name: 'Open navigation', exact: true }).evaluate((node) => document.activeElement === node), true)
  await menu(page)
  const box = await drawer.boundingBox()
  const viewport = page.viewportSize()
  const point = box.x > 1 ? { x: 0, y: viewport.height / 2 } : box.x + box.width < viewport.width - 1
    ? { x: viewport.width - 1, y: viewport.height / 2 } : { x: viewport.width / 2, y: viewport.height - 1 }
  assert.ok(point.x < box.x || point.x > box.x + box.width || point.y < box.y || point.y > box.y + box.height, 'No clickable backdrop area')
  await page.mouse.click(point.x, point.y)
  await page.waitForFunction(() => !document.querySelector('#navigation-drawer').open)
  // Check the close control separately from Escape/backdrop.
  await menu(page)
  await page.getByRole('button', { name: 'Close navigation', exact: true }).click()
  // A close event queued by one opening must not close the next opening.
  await menu(page)
  await page.getByRole('button', { name: 'Close navigation', exact: true }).click()
  await menu(page)
  await page.waitForTimeout(100)
  assert.equal(await drawer.evaluate((node) => node.matches(':modal')), true, 'Rapid reopen was closed by stale event')
  await page.getByRole('button', { name: 'Close navigation', exact: true }).click()
  activeResult.checks.drawer = { initialFocusInside: true, tabFocusContained: true, backgroundFocusRejected: true, escapeAndReturnFocus: true, backdrop: true, closeButton: true, rapidReopen: true }
  for (const id of sections) await navigateSection(page, id)
  assert.equal(await page.evaluate(() => window.__sections.canvas === document.querySelector('.black-hole canvas')), true, 'Section anchors remounted canvas')
  assert.deepEqual(await page.evaluate(() => window.__sections.phases.filter((phase) => phase && phase !== 'idle')), [], 'Same-document anchors started black-hole transit')
  activeResult.checks.scene = { sameCanvas: true, sectionTransitPhases: [] }
  const calls = await page.evaluate(() => window.__sections.scrollCalls.filter((call) => ['hero', 'interests', 'projects', 'coursework', 'about', 'contact'].includes(call.id)))
  for (const id of sections) assert.ok(calls.some((call) => call.id === id && (reducedMotion ? call.behavior !== 'smooth' : call.behavior === 'smooth')), `${id} needs motion-aware scrolling`)
  const scrollBehavior = await page.evaluate(() => getComputedStyle(document.documentElement).scrollBehavior)
  report.testsScrollBehavior ??= {}
  report.testsScrollBehavior[name] = scrollBehavior
  if (reducedMotion) assert.notEqual(scrollBehavior, 'smooth', 'Reduced motion must not force smooth scroll')
  activeResult.checks.scrolling = { reducedMotion, scrollBehavior, calls }
  if (name === 'desktop') await checkReadingTopicRelease(page)
  await navigateSection(page, 'projects')
  await navigateSection(page, 'about')
  await page.goBack()
  await settledSection(page, 'projects')
  await page.goForward()
  await settledSection(page, 'about')
  await page.reload()
  await settledSection(page, 'about')
  activeResult.checks.history = { backToProjects: true, forwardToAbout: true, reloadAbout: true }
  await page.goto(baseURL + '/#projects')
  await settledSection(page, 'projects')
  activeResult.checks.initialDeepLink = { hash: '#projects', focusedAndVisible: true }
  await navigateSection(page, 'projects')
  await selectCategory(page, 'coursework', 'All coursework')
  await filterStatus(page, 'All statuses', 'coursework')
  await selectCategory(page, 'projects', 'All projects')
  await filterStatus(page, 'All statuses')
  const projectMatrix = await filterMatrix(page, 'projects', content.coursework, { category: 'All coursework', status: 'all' })
  // Retain a filtered project subset while exercising every academic combination.
  await selectCategory(page, 'projects', 'Systems')
  await filterStatus(page, 'Ongoing')
  const systemsOngoing = matchingItems(content.projects, 'ongoing', 'systems')
  await settledCards(page, 'projects', systemsOngoing, 'Systems', 'Ongoing')
  const academicMatrix = await filterMatrix(page, 'coursework', systemsOngoing, { category: 'Systems', status: 'ongoing' })
  await selectCategory(page, 'coursework', 'All coursework')
  await filterStatus(page, 'All statuses', 'coursework')
  await settledCards(page, 'coursework', content.coursework, 'All coursework', 'All statuses')
  await selectCategory(page, 'projects', 'All projects')
  await filterStatus(page, 'All statuses')
  await settledCards(page, 'projects', content.projects, 'All projects', 'All statuses')
  const matrix = [...projectMatrix, ...academicMatrix]
  const count = (rows, category, status) => rows.find((row) => row.category === category && row.status === status).count
  activeResult.checks.filters = { oracle: 'src/data/projects.ts literal declarations, independent of rendered DOM and UI predicates',
    systemsOngoingProjects: count(projectMatrix, 'Systems', 'ongoing'), academicDataUnknown: count(academicMatrix, 'Data + AI', 'unknown'),
    academicDataCompleted: count(academicMatrix, 'Data + AI', 'completed'), systemsUnknownProjects: count(projectMatrix, 'Systems', 'unknown'),
    emptyAnnouncements: matrix.some((row) => row.count === 0), emptyCombinations: matrix.filter((row) => row.count === 0).length,
    independentBothDirections: true, restoredProjects: content.projects.length, restoredCoursework: content.coursework.length, matrix }
  await checkResumeMarkup(page)
  await cleanLayout(page)
  await shot(page, name)
  if (!reducedMotion) {
    await page.getByRole('switch', { name: 'Visual animations', exact: true }).click()
    await page.waitForFunction(() => document.documentElement.dataset.motion === 'off')
    await page.reload()
    await page.getByRole('button', { name: 'Open navigation', exact: true }).waitFor()
    // Hydration initially matches server markup. Wait for React's deferred
    // preference restoration rather than sampling that intentional first frame.
    await page.waitForFunction(() => document.documentElement.dataset.motion === 'off' && document.querySelector('[role="switch"]')?.getAttribute('aria-checked') === 'false')
    assert.equal(await page.getByRole('switch', { name: 'Visual animations', exact: true }).getAttribute('aria-checked'), 'false', 'Motion preference was not persisted')
    await page.evaluate(() => { window.__sections.scrollCalls = [] })
    await navigateSection(page, 'contact')
    assert.equal(await page.evaluate(() => window.__sections.scrollCalls.some((call) => call.behavior === 'smooth')), false, 'Persisted motion-off anchor scrolled smoothly')
    activeResult.checks.motionOff = { persistedAfterReload: true, noSmoothAnchorScroll: true }
  }
}
async function run(name, options, check) {
  if (only.size && !only.has(name)) return
  const context = await browser.newContext({ viewport: { width: 1440, height: 1000 }, reducedMotion: 'no-preference', ...options })
  // Keep the runner local even if page markup includes remote fonts or embeds.
  await context.route('**/*', (route) => {
    const url = new URL(route.request().url())
    return ['http:', 'https:'].includes(url.protocol) && url.origin !== new URL(baseURL).origin ? route.abort() : route.continue()
  })
  await context.addInitScript(instrument)
  const page = await context.newPage()
  page.setDefaultTimeout(15000)
  const result = { name, errors: [], console: [], passed: false, layouts: [], sections: [], checks: {} }
  activeResult = result
  page.on('pageerror', (error) => result.errors.push({ url: page.url(), message: error.message }))
  page.on('console', (message) => { if (message.type() === 'error') result.console.push({ url: page.url(), message: message.text() }) })
  try {
    await check(page)
    assert.deepEqual(result.errors, [], 'Uncaught page errors')
    assert.deepEqual(result.console.filter((entry) => /hydration|did not match|server html|Minified React error|hydrating/i.test(entry.message)), [], 'Hydration errors')
    result.passed = true
  } catch (error) {
    result.failure = error.stack
    await shot(page, `${name}-failure`).catch(() => {})
    process.exitCode = 1
  } finally {
    report.tests.push(result)
    await context.close()
    await writeFile(join(output, 'report.json'), JSON.stringify(report, null, 2))
    console.log(`${result.passed ? 'PASS' : 'FAIL'} ${name}${result.failure ? ': ' + result.failure : ''}`)
  }
}
try {
  content = await loadContentContract()
  report.contentExpectations = { source: 'literal declarations, not current DOM', projects: content.projects.map(({ id, lifecycle }) => ({ id, lifecycle })),
    coursework: content.coursework.map(({ id, lifecycle }) => ({ id, lifecycle })), resume: content.resume }
  const { chromium, modulePath } = await findPlaywright()
  const executablePath = await findChromium(chromium)
  browser = await chromium.launch({ headless: !argv.includes('--headed'), executablePath, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
  Object.assign(report, { modulePath, executablePath, browserVersion: browser.version() })
  for (const [name, width, reduced] of [['desktop', 1440, false], ['mobile', 390, false], ['narrow', 320, false], ['reduced-motion', 1440, true]])
    await run(name, { viewport: { width, height: width < 500 ? 844 : 1000 }, reducedMotion: reduced ? 'reduce' : 'no-preference' }, (page) => checkHome(page, name, reduced))
  await run('contact-contrast', { reducedMotion: 'reduce' }, checkContactContrast)
  await run('contact-actions', { reducedMotion: 'reduce' }, checkContactActions)
  await run('about-dive', {}, (page) => checkAboutRecord(page, 'animated'))
  await run('about-reduced', { viewport: { width: 320, height: 844 }, reducedMotion: 'reduce' }, (page) => checkAboutRecord(page, 'reduced'))
  await run('about-off', { viewport: { width: 390, height: 844 } }, (page) => checkAboutRecord(page, 'off'))
  await run('about-no-js', { javaScriptEnabled: false }, (page) => checkAboutRecord(page, 'native'))
  for (const [name, width, height, imageWidth, maxBytes] of [
    ['fallback-mobile', 390, 844, 1280, 20480],
    ['fallback-desktop', 1440, 900, 1920, 40960],
    ['fallback-wide', 1920, 1080, 2560, 61440],
  ]) {
    await run(name, { viewport: { width, height }, javaScriptEnabled: false, reducedMotion: 'reduce' },
      (page) => checkFallbackQuality(page, name, imageWidth, maxBytes))
  }
  await run('no-js', { javaScriptEnabled: false }, async (page) => {
    await page.goto(baseURL + '/')
    const articleCount = content.projects.length + content.coursework.length
    assert.equal(await page.locator('main article').count(), articleCount)
    await page.locator('.menu-fallback summary').click()
    for (const id of sections) {
      const link = page.locator(`.static-section-nav a[href="/#${id}"]`).first()
      assert.ok(await link.count(), `${id} needs a no-JS visible anchor`)
      await link.click()
      await settledSection(page, id, false)
    }
    await cleanLayout(page)
    activeResult.checks.nativeNavigation = { anchors: [...sections], prerenderedArticles: articleCount }
    await shot(page, 'no-js')
  })
  await run('routes', {}, async (page) => {
    await useStaticScene(page)
    for (const [route, count] of [['projects', content.projects.length], ['coursework', content.coursework.length], ['about', 0], ['contact', 0]]) {
      await page.goto(`${baseURL}/${route}/`)
      await page.getByRole('button', { name: 'Open navigation', exact: true }).waitFor()
      assert.equal(await page.locator('main h1').count(), 1)
      assert.equal(await page.locator('main article').count(), count)
      await cleanLayout(page)
      const drawer = await menu(page)
      for (const id of sections) assert.equal(await drawer.locator(`#primary-navigation a[href="/#${id}"]`).count(), 1)
      await drawer.locator('#primary-navigation a[href="/#projects"]').click()
      await settledSection(page, 'projects')
      await page.goBack()
      await page.waitForURL(`**/${route}/`)
      await page.locator('main h1').waitFor()
      activeResult.checks.legacyRoutes ??= []
      activeResult.checks.legacyRoutes.push({ route, articles: count, returnToProjectsFocusedAndVisible: true, backToStandalone: true })
      await shot(page, `legacy-${route}`)
    }
    // Exercise genuine SPA legacy route trips with an actual local anchor.
    await page.goto(baseURL + '/')
    await page.evaluate(() => { window.__sections.phases = []; const link = document.createElement('a'); link.href = '/about/'; link.id = 'acceptance-legacy-link'; link.textContent = 'Legacy About'; document.querySelector('.site-shell').append(link) })
    await page.locator('#acceptance-legacy-link').click()
    await page.waitForURL('**/about/')
    await page.waitForFunction(() => document.querySelector('main h1') && !document.querySelector('#hero'))
    assert.ok(await page.evaluate(() => window.__sections.phases.some((phase) => phase && phase !== 'idle')), 'Cross-page legacy trip bypassed transit')
    activeResult.checks.crossPageTransit = await page.evaluate(() => window.__sections.phases.filter(Boolean))
  })
} catch (error) {
  report.failure = error.stack
  process.exitCode = 1
} finally {
  await browser?.close()
  report.finishedAt = new Date().toISOString()
  await writeFile(join(output, 'report.json'), JSON.stringify(report, null, 2))
  console.log(`Report: ${join(output, 'report.json')}`)
}
