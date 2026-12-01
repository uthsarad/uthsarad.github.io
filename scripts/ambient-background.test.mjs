import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const fromRoot = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8')
const index = fromRoot('index.html')
const background = fromRoot('src/components/ui/AmbientBackground.tsx')
const blackHole = fromRoot('src/components/ui/BlackHole.tsx')
const css = fromRoot('src/styles/black-hole.css')

test('first paint is not hidden behind an arrival screen or external font stylesheet', () => {
  assert.doesNotMatch(index, /space-arrival|data-arrival|hero-grid\s*\{\s*visibility:\s*hidden/i)
  assert.doesNotMatch(index, /fonts\.googleapis\.com|fonts\.gstatic\.com/i)
})

test('mobile animation remains static until the visitor explicitly opts in', () => {
  assert.match(blackHole, /matchMedia\('\(max-width: 700px\), \(pointer: coarse\)'\)/)
  assert.match(blackHole, /const animate = allowed && \(requiresConsent === false \|\| \(requiresConsent === true && optedIn\)\)/)
  assert.match(blackHole, /className="ambient-motion-control"\s+aria-pressed=\{optedIn\}/)
  assert.match(blackHole, /data-motion=\{animate\}/)
  assert.match(css, /min-height: 44px/)
})

test('hard motion and data-saving policies still gate optional renderer startup', () => {
  assert.match(blackHole, /const allowed = enabled && !reducedMotion && !saveData/)
  assert.match(blackHole, /if \(!root \|\| !animate\) return/)
  assert.match(blackHole, /if \(!canvas \|\| !root \|\| !animate\) return/)
  assert.match(background, /<BlackHole page=\{page\} scene=\{scene\} section=\{section\} enabled=\{motionEnabled\} \/>/)
})
