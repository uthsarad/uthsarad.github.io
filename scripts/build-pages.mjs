import { readFile, writeFile, mkdir } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { pageTree } from '../dist-ssr/entry-server.js'
import { renderPage } from './render-page.mjs'

// Each route gets a real HTML document for GitHub Pages, including on refresh.
// All documents share Vite's fingerprinted assets and the same React shell.
const root = new URL('../', import.meta.url)
const pages = JSON.parse(
  await readFile(new URL('src/data/pages.json', root), 'utf8'),
)
const template = await readFile(new URL('dist/index.html', root), 'utf8')
const manifest = JSON.parse(
  await readFile(new URL('dist/.vite/manifest.json', root), 'utf8'),
)
function preloadPage(entry) {
  const scripts = new Set()
  const styles = new Set()
  const visit = (key) => {
    const chunk = manifest[key]
    if (!chunk) throw new Error(`Missing production manifest entry: ${key}`)
    if (scripts.has(chunk.file)) return
    scripts.add(chunk.file)
    for (const dependency of chunk.imports ?? []) visit(dependency)
    for (const css of chunk.css ?? []) styles.add(css)
  }
  visit(entry)
  // A prerendered route needs its own CSS before hydration, including without JS.
  const link = (rel, file) => `    <link rel="${rel}" crossorigin href="/${file}" />`
  const missing = (file) => !template.includes(`href="/${file}"`) && !template.includes(`src="/${file}"`)
  return [...[...styles].filter(missing).map((f) => link('stylesheet', f)),
    ...[...scripts].filter(missing).map((f) => link('modulepreload', f))].join('\n')
}
const origin = 'https://uthsarad.github.io'
const escapeHtml = (value) =>
  value
    .replaceAll('&', '&amp;')
    .replaceAll('"', '&quot;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')

for (const page of Object.values(pages)) {
  const content = await renderPage(pageTree(page.href))
  const url = origin + page.href
  const metadata = {
    description: page.description,
    'og:title': page.title,
    'og:type': page.component === 'Study' ? 'article' : 'website',
    'og:image': origin + page.image,
    'og:image:alt': page.component === 'Study' ? page.title : 'Uthsara Dahanaike, personal portfolio',
    'twitter:image': origin + page.image,
    'og:description': page.description,
    'og:url': url,
    'twitter:title': page.title,
    'twitter:description': page.description,
  }
  let html = template.replace(
    /<title>[^<]*<\/title>/,
    `<title>${escapeHtml(page.title)}</title>`,
  )
  html = html.replace(/<meta\b[^>]*>/g, (tag) => {
    const key = tag.match(/(?:name|property)="([^"]+)"/)?.[1]
    return metadata[key]
      ? tag.replace(/content="[^"]*"/, `content="${escapeHtml(metadata[key])}"`)
      : tag
  })
  html = html.replace(
    /<link\b[^>]*rel="canonical"[^>]*>/,
    `<link rel="canonical" href="${url}" />`,
  )
  html = html.replace(
    '<div id="root"></div>',
    () => `<div id="root">${content}</div>`,
  )
  // Fetch only this page's content in parallel with the runtime, avoiding a
  // lazy-import waterfall on direct visits without downloading every page.
  html = html.replace(
    '</head>',
    preloadPage(`src/sections/${page.component}.tsx`) + '\n  </head>',
  )
  const directory = new URL('dist' + page.href, root)
  await mkdir(directory, { recursive: true })
  await writeFile(new URL('index.html', directory), html)
  console.log('Page: ' + page.href)
}

const sitemap =
  '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
  Object.values(pages)
    .map((page) => `  <url><loc>${origin + page.href}</loc></url>`)
    .join('\n') +
  '\n</urlset>\n'
await writeFile(new URL('dist/sitemap.xml', root), sitemap)
console.log('Generated sitemap in ' + fileURLToPath(new URL('dist/', root)))
