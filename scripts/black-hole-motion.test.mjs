import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { runInNewContext } from 'node:vm'
import ts from 'typescript'

// Run the production model and particle generator. Assuming the settings' maximum
// mass instead of reading the actual model previously hid a ~5,000x speed error.
function loadSource(path) {
  const url = new URL(path, import.meta.url)
  const compiled = ts.transpileModule(readFileSync(url, 'utf8'), {
    fileName: url.pathname,
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
    reportDiagnostics: true,
  })
  assert.deepEqual(compiled.diagnostics ?? [], [])
  const exports = {}
  runInNewContext(compiled.outputText, { exports }, { timeout: 5000 })
  return exports
}

const { BlackHolePhysicalModel } = loadSource('../src/lib/blackHolePhysical/model.ts')
const { buildDiscParticleConstants } = loadSource('../src/lib/blackHolePhysical/discParticleGlsl.ts')
const { DISC_TIME_SCALE, IDLE_MOTION_RATE, createFrameGate } = loadSource('../src/lib/blackHolePhysical/motion.ts')
const rings = [...buildDiscParticleConstants().matchAll(/vec4\(([\d.e+-]+),\s*([\d.e+-]+),/g)]
  .map((match) => (Number(match[1]) + Number(match[2])) / 2)
assert.ok(rings.length > 0, 'Read the actual shader ring parameters')

// This expression must stay in sync with the production shader, not a guessed rate.
const shader = readFileSync(new URL('../src/shaders/blackHolePhysicalCore.glsl', import.meta.url), 'utf8')
assert.match(shader, /float dphi_dt = u_avg \* sqrt\(0\.5 \* u_avg\);/)
const angularSpeed = (inverseRadius, time) => inverseRadius * Math.sqrt(0.5 * inverseRadius) * time

for (const radius of [12, 19, 48]) {
  test(`Disc stays slow but moving at camera radius ${radius}`, () => {
    const model = new BlackHolePhysicalModel()
    model.startRadius.setValue(radius)
    const before = model.t
    model.updateOrbit(DISC_TIME_SCALE)
    const seconds = model.t - before
    for (const inverseRadius of rings) {
      const speed = angularSpeed(inverseRadius, seconds)
      assert.ok(speed > 0.001, 'Disc remains animated, not frozen')
      assert.ok(speed < 0.015, `Ring is too fast: ${speed} rad/s`)
      assert.ok(2 * Math.PI / speed > 400, 'Every ring takes over six minutes per turn')
    }
  })
}

test('Disc speed is independent of desktop/mobile frame rate', () => {
  const advance = (fps) => {
    const model = new BlackHolePhysicalModel()
    model.startRadius.setValue(19)
    for (let frame = 0; frame < fps; frame++) model.updateOrbit(DISC_TIME_SCALE / fps)
    return model.t
  }
  assert.ok(Math.abs(advance(20) - advance(30)) < 1e-10)
})

test('A zero time step does not advance the disc', () => {
  const model = new BlackHolePhysicalModel()
  model.updateOrbit(DISC_TIME_SCALE)
  const before = model.t
  model.updateOrbit(0)
  assert.equal(model.t, before)
})

test('Renderer and voyage consume the tested slow-motion settings', () => {
  const component = readFileSync(new URL('../src/components/ui/BlackHole.tsx', import.meta.url), 'utf8')
  assert.match(component, /timeScale:\s*DISC_TIME_SCALE\b/)
  const voyage = readFileSync(new URL('../src/lib/blackHolePhysical/voyage.ts', import.meta.url), 'utf8')
  assert.match(voyage, /const s = now \/ 1000 \* IDLE_MOTION_RATE/)
  assert.ok(IDLE_MOTION_RATE > 0 && IDLE_MOTION_RATE <= 0.25)
  const renderer = readFileSync(new URL('../src/lib/blackHolePhysical/webgl.ts', import.meta.url), 'utf8')
  assert.match(renderer, /createFrameGate\(maxFps\)/)
  assert.match(renderer, /if \(shouldRenderFrame\(ts\)\)/)
})

for (const refreshRate of [60, 120, 144]) {
  for (const maxFps of [20, 30]) {
    test(`${maxFps} FPS remains stable on a ${refreshRate} Hz display with timestamp rounding`, () => {
      const shouldRender = createFrameGate(maxFps)
      let rendered = 0
      for (let frame = 1; frame <= refreshRate * 10; frame++) {
        const timestamp = Math.round(frame * 1000 / refreshRate * 10) / 10 + (frame % 3 - 1) * 0.1
        if (shouldRender(timestamp)) rendered++
      }
      assert.ok(rendered >= maxFps * 10 - 1, `Lost render slots: ${rendered}`)
      assert.ok(rendered <= maxFps * 10 + 1, `Exceeded frame budget: ${rendered}`)
    })
  }
}

test('A long pause skips missed frame slots without a catch-up burst', () => {
  const shouldRender = createFrameGate(30)
  assert.equal(shouldRender(0), true)
  assert.equal(shouldRender(300000), true)
  for (const timestamp of [300000, 300001, 300016]) assert.equal(shouldRender(timestamp), false)
  assert.equal(shouldRender(300033.3), true)
})

test('Invalid frame limits fail explicitly', () => {
  for (const value of [0, -1, NaN, Infinity]) {
    assert.throws(() => createFrameGate(value), /maxFps must be positive and finite/)
  }
})
