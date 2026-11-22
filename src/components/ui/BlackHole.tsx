// A black hole drawn by a raw WebGL2 shader. Every pixel traces a light ray
// through Schwarzschild spacetime (units of the Schwarzschild radius, so the
// horizon sits at r = 1) and shades each crossing of the accretion disk it
// meets. That produces the real lensing: the far side of the disk bends over
// and under the shadow, with a photon ring at the edge. Written for this site;
// there is no third-party runtime and no network request.
import { useEffect, useRef, useState } from 'react'
import type { SceneId } from '@/lib/scene'
import type { PageId } from '@/lib/pages'

const vertex = `#version 300 es
in vec2 position;
void main() { gl_Position = vec4(position, 0.0, 1.0); }`

const fragment = `#version 300 es
precision highp float;
uniform vec2 resolution;
uniform float elapsed;
uniform float tilt;
uniform float extent;
out vec4 fragColor;

const float TAU = 6.28318531;
const float R_IN = 3.0;
const float R_OUT = 9.5;
const float FAR = 32.0;
const float B_CRIT = 2.598;
const float DPHI = 0.06;
const float COS_D = 0.99820054;
const float SIN_D = 0.05996401;
const int STEPS = 130;

// Dark blue at the cool outer edge, ice blue where the disk is hottest.
vec3 palette(float t) {
  const vec3 navy = vec3(0.015, 0.04, 0.25);
  const vec3 cobalt = vec3(0.05, 0.16, 0.72);
  const vec3 azure = vec3(0.16, 0.45, 1.0);
  const vec3 sky = vec3(0.42, 0.72, 1.0);
  const vec3 ice = vec3(0.7, 0.87, 1.0);
  t = clamp(t, 0.0, 1.0) * 4.0;
  if (t < 1.0) return mix(navy, cobalt, t);
  if (t < 2.0) return mix(cobalt, azure, t - 1.0);
  if (t < 3.0) return mix(azure, sky, t - 2.0);
  return mix(sky, ice, t - 3.0);
}

float hash21(vec2 p) {
  p = fract(p * vec2(233.34, 851.73));
  p += dot(p, p + 23.45);
  return fract(p.x * p.y);
}

// Value noise whose second axis wraps every "period" cells, so it can run
// around the disk without a seam.
float vnoise(vec2 p, float period) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  float y0 = mod(i.y, period);
  float y1 = mod(i.y + 1.0, period);
  float a = hash21(vec2(i.x, y0));
  float b = hash21(vec2(i.x + 1.0, y0));
  float c = hash21(vec2(i.x, y1));
  float d = hash21(vec2(i.x + 1.0, y1));
  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
}

// Streaks that follow the orbit. Inner gas turns faster than outer gas.
float streaks(float r, float az) {
  float turn = (az - elapsed * 3.3 * pow(r, -1.5)) / TAU;
  vec2 p = vec2(r * 1.5, turn * 32.0);
  return 0.55 * vnoise(p, 32.0)
       + 0.45 * vnoise(p * 2.0, 64.0);
}

vec4 diskSample(vec3 pos, float r, vec3 toCam) {
  float fade = smoothstep(R_IN - 0.3, R_IN + 0.4, r)
             * (1.0 - smoothstep(R_OUT - 3.2, R_OUT, r));
  if (fade < 0.002) return vec4(0.0);
  // Gas approaching the camera is boosted, gas receding is dimmed.
  float beta = min(sqrt(0.5 / max(r - 1.0, 0.01)), 0.72);
  vec3 orbit = normalize(vec3(-pos.z, 0.0, pos.x));
  float gamma = inversesqrt(1.0 - beta * beta);
  float g = sqrt(max(1.0 - 1.0 / r, 0.0))
          / (gamma * (1.0 - beta * dot(orbit, toCam)));
  float grain = streaks(r, atan(pos.z, pos.x));
  float beam = clamp(pow(g, 2.6), 0.05, 3.5);
  float inner = pow(R_IN / r, 1.5);
  float heat = clamp(inner * (0.42 + 0.62 * g) + 0.16 * (grain - 0.5), 0.0, 1.0);
  float bright = (0.5 + 1.4 * pow(R_IN / r, 1.1))
               * (0.4 + 1.2 * grain)
               * (0.18 + 0.82 * beam);
  vec3 emission = palette(heat) * (1.0 - exp(-bright * 0.9));
  return vec4(emission, fade * clamp(0.5 + 0.9 * grain, 0.0, 0.97));
}

void main() {
  vec2 p = (gl_FragCoord.xy - 0.5 * resolution)
         / (0.5 * min(resolution.x, resolution.y)) * extent;
  float b = max(length(p), 0.001);
  vec3 col = vec3(0.0);
  float a = 0.0;
  bool escaped = true;

  // Rays this far out never reach the disk or the hole.
  if (b < R_OUT + 1.5) {
    escaped = false;
    vec2 dir = p / b;
    float st = sin(tilt);
    float ct = cos(tilt);
    // The ray stays in one plane, spanned by the camera direction (e1) and the
    // screen-space offset direction (e2). In it, u = 1/r obeys
    // u'' = -u + 1.5 u^2, integrated over the polar angle phi.
    vec3 e1 = vec3(0.0, st, ct);
    vec3 e2 = vec3(dir.x, dir.y * ct, -dir.y * st);
    float u = 1.0 / FAR;
    float du = sqrt(max(1.0 / (b * b) - u * u + u * u * u, 0.0));
    float phi = asin(min(b / FAR, 1.0));
    float c = cos(phi);
    float s = sin(phi);
    float y0 = (c * e1.y + s * e2.y) / u;
    for (int i = 0; i < STEPS; i++) {
      float acc = -u + 1.5 * u * u;
      float un = u + du * DPHI + 0.5 * acc * DPHI * DPHI;
      float dun = du + 0.5 * (acc + (-un + 1.5 * un * un)) * DPHI;
      float cn = c * COS_D - s * SIN_D;
      float sn = s * COS_D + c * SIN_D;
      if (un >= 1.0) break;
      float y1 = (cn * e1.y + sn * e2.y) / un;
      if (y0 * y1 < 0.0) {
        float f = y0 / (y0 - y1);
        float uh = mix(u, un, f);
        vec2 dh = normalize(mix(vec2(c, s), vec2(cn, sn), f));
        vec3 radial = dh.x * e1 + dh.y * e2;
        vec3 around = -dh.y * e1 + dh.x * e2;
        float duh = mix(du, dun, f);
        vec3 travel = normalize(around - (duh / uh) * radial);
        vec4 hit = diskSample(radial / uh, 1.0 / uh, -travel);
        col += (1.0 - a) * hit.rgb * hit.a;
        a += (1.0 - a) * hit.a;
        if (a > 0.99) break;
      }
      u = un; du = dun; c = cn; s = sn; y0 = y1;
      if (u < 1.0 / FAR && du < 0.0) { escaped = true; break; }
    }
  }

  // Swallowed by the horizon, or orbiting too long to be seen again.
  if (!escaped) a = 1.0;

  if (b > B_CRIT) {
    float halo = exp(-(b - B_CRIT) * 1.15);
    float ring = exp(-pow((b - 2.68) / 0.07, 2.0));
    float glow = clamp(halo * 0.26 + ring * 0.8, 0.0, 1.0);
    vec3 tint = mix(vec3(0.09, 0.26, 0.95), vec3(0.62, 0.84, 1.0), ring);
    col += (1.0 - a) * tint * glow;
    a += (1.0 - a) * glow;
  }

  col = max(col + (hash21(gl_FragCoord.xy) - 0.5) * (1.0 / 255.0) * a, 0.0);
  fragColor = vec4(col, a);
}`

function createProgram(gl: WebGL2RenderingContext) {
  const program = gl.createProgram()
  const buffer = gl.createBuffer()
  const shaders: WebGLShader[] = []
  const release = () => {
    shaders.forEach((shader) => gl.deleteShader(shader))
    if (buffer) gl.deleteBuffer(buffer)
    if (program) gl.deleteProgram(program)
  }
  if (!program || !buffer) {
    release()
    return null
  }
  for (const [type, source] of [
    [gl.VERTEX_SHADER, vertex],
    [gl.FRAGMENT_SHADER, fragment],
  ] as const) {
    const shader = gl.createShader(type)
    if (!shader) {
      release()
      return null
    }
    shaders.push(shader)
    gl.shaderSource(shader, source)
    gl.compileShader(shader)
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      if (import.meta.env.DEV) console.warn(gl.getShaderInfoLog(shader))
      release()
      return null
    }
    gl.attachShader(program, shader)
  }
  gl.linkProgram(program)
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    if (import.meta.env.DEV) console.warn(gl.getProgramInfoLog(program))
    release()
    return null
  }
  gl.useProgram(program)
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer)
  gl.bufferData(
    gl.ARRAY_BUFFER,
    new Float32Array([-1, -1, 3, -1, -1, 3]),
    gl.STATIC_DRAW,
  )
  const position = gl.getAttribLocation(program, 'position')
  gl.enableVertexAttribArray(position)
  gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0)
  return {
    release,
    resolution: gl.getUniformLocation(program, 'resolution'),
    elapsed: gl.getUniformLocation(program, 'elapsed'),
    tilt: gl.getUniformLocation(program, 'tilt'),
    extent: gl.getUniformLocation(program, 'extent'),
  }
}

// Half the canvas width, in Schwarzschild radii, at scale 1.
const viewExtent = 11
// tilt: camera height above the disk plane (radians). Low is edge-on, where the
// lensed halo is most dramatic; high opens the disk toward face-on.
// spin: how fast the disk turns.
const views: Record<SceneId, { tilt: number; scale: number; spin: number }> = {
  home: { tilt: 0.3, scale: 1, spin: 1 },
  security: { tilt: 0.16, scale: 1.06, spin: 0.6 },
  data: { tilt: 0.52, scale: 0.92, spin: 1.5 },
  projects: { tilt: 0.36, scale: 0.98, spin: 1.1 },
  coursework: { tilt: 0.24, scale: 0.92, spin: 0.9 },
  about: { tilt: 0.44, scale: 1.15, spin: 0.8 },
  contact: { tilt: 0.62, scale: 0.9, spin: 1.2 },
}

export function BlackHole({
  page,
  scene,
  enabled,
}: {
  page: PageId
  scene: SceneId
  enabled: boolean
}) {
  const host = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const props = useRef({ scene, enabled })
  const refresh = useRef<() => void>()
  const [generation, setGeneration] = useState(0)
  useEffect(() => {
    props.current = { scene, enabled }
    refresh.current?.()
  }, [scene, enabled])

  useEffect(() => {
    const container = host.current
    const canvas = canvasRef.current
    if (!container || !canvas) return
    let disposed = false,
      lost = false,
      frame = 0,
      previous = 0,
      elapsed = 2
    let program: ReturnType<typeof createProgram> = null
    let gl: WebGL2RenderingContext | null = null
    let resizeObserver: ResizeObserver | undefined
    const current = { ...views[props.current.scene] }
    let scroll = 0,
      currentScroll = 0
    let scrollHeight = document.documentElement.scrollHeight - innerHeight
    const measureScroll = () => {
      scroll =
        scrollHeight > 0 ? Math.min(1, Math.max(0, scrollY / scrollHeight)) : 0
    }
    const draw = () => {
      if (!gl || !program || lost) return
      gl.viewport(0, 0, canvas.width, canvas.height)
      gl.uniform2f(program.resolution, canvas.width, canvas.height)
      // Scrolling spins the disk and opens it slightly.
      gl.uniform1f(program.elapsed, elapsed + currentScroll * 6)
      gl.uniform1f(program.tilt, current.tilt + currentScroll * 0.18)
      gl.uniform1f(program.extent, viewExtent / current.scale)
      gl.drawArrays(gl.TRIANGLES, 0, 3)
    }
    const resize = () => {
      const width = Math.max(
        1,
        Math.round(
          Math.min(
            innerWidth < 760 ? 520 : 760,
            container.clientWidth * Math.min(devicePixelRatio || 1, 1.5),
          ),
        ),
      )
      if (canvas.width === width && canvas.height === width) return
      canvas.width = width
      canvas.height = width
      draw()
    }
    const tick = (now: number) => {
      frame = 0
      if (disposed || lost || document.hidden || !props.current.enabled) return
      const delta = now - previous
      if (delta >= 1000 / 24) {
        const seconds = Math.min(delta / 1000, 0.1)
        previous = now
        const target = views[props.current.scene]
        const blend = 1 - Math.exp(-seconds * 4)
        currentScroll += (scroll - currentScroll) * blend
        current.tilt += (target.tilt - current.tilt) * blend
        current.scale += (target.scale - current.scale) * blend
        current.spin += (target.spin - current.spin) * blend
        elapsed += seconds * current.spin
        draw()
      }
      frame = requestAnimationFrame(tick)
    }
    const sync = () => {
      cancelAnimationFrame(frame)
      frame = 0
      if (!program || disposed || lost) return
      measureScroll()
      const running = props.current.enabled && !document.hidden
      container.dataset.renderState = running ? 'running' : 'paused'
      if (running) {
        previous = performance.now()
        frame = requestAnimationFrame(tick)
      } else {
        // Hold still on the selected view when motion is disabled.
        Object.assign(current, views[props.current.scene])
        currentScroll = scroll
        draw()
      }
    }
    const onScroll = () => {
      if (props.current.enabled) measureScroll()
    }
    const onResize = () => {
      scrollHeight = document.documentElement.scrollHeight - innerHeight
      measureScroll()
    }
    const onLost = (event: Event) => {
      event.preventDefault()
      lost = true
      cancelAnimationFrame(frame)
      container.dataset.renderState = 'fallback'
    }
    const onRestored = () => setGeneration((value) => value + 1)
    canvas.addEventListener('webglcontextlost', onLost)
    canvas.addEventListener('webglcontextrestored', onRestored)
    document.addEventListener('visibilitychange', sync)
    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('resize', onResize)
    refresh.current = sync
    measureScroll()
    const initialize = () => {
      if (disposed) return
      gl = canvas.getContext('webgl2', {
        alpha: true,
        antialias: false,
        powerPreference: 'low-power',
      })
      program = gl && createProgram(gl)
      if (!gl || !program) return // The SVG fallback stays in place.
      resizeObserver = new ResizeObserver(() => {
        scrollHeight = document.documentElement.scrollHeight - innerHeight
        measureScroll()
        resize()
      })
      resizeObserver.observe(container)
      resizeObserver.observe(document.body)
      resize()
      draw()
      sync()
    }
    // The SVG paints immediately; decorative WebGL waits for idle time.
    const idle =
      'requestIdleCallback' in window
        ? window.requestIdleCallback(initialize, { timeout: 1200 })
        : undefined
    const timer =
      idle === undefined ? window.setTimeout(initialize, 150) : undefined
    return () => {
      disposed = true
      if (idle !== undefined) window.cancelIdleCallback(idle)
      if (timer !== undefined) window.clearTimeout(timer)
      refresh.current = undefined
      cancelAnimationFrame(frame)
      resizeObserver?.disconnect()
      canvas.removeEventListener('webglcontextlost', onLost)
      canvas.removeEventListener('webglcontextrestored', onRestored)
      document.removeEventListener('visibilitychange', sync)
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('resize', onResize)
      program?.release()
      delete container.dataset.renderState
    }
  }, [generation])

  return (
    <div className="black-hole" data-page={page} data-scene={scene}>
      <div className="black-hole-glow" />
      <svg
        className="black-hole-fallback"
        viewBox="0 0 500 500"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id="black-hole-disk" x1="0" x2="1" y1="0" y2="0">
            <stop offset="0" stopColor="#12329e" />
            <stop offset="0.55" stopColor="#3f86ff" />
            <stop offset="1" stopColor="#cfeaff" />
          </linearGradient>
        </defs>
        <g fill="none" stroke="url(#black-hole-disk)">
          <circle cx="250" cy="250" r="78" strokeWidth="1.2" opacity="0.45" />
          <ellipse cx="250" cy="250" rx="95" ry="28" strokeWidth="3" />
          <ellipse cx="250" cy="250" rx="140" ry="42" strokeWidth="2" />
          <ellipse cx="250" cy="250" rx="190" ry="57" strokeWidth="1.2" />
        </g>
        <circle cx="250" cy="250" r="59" fill="#010208" />
        <circle
          cx="250"
          cy="250"
          r="63"
          fill="none"
          stroke="#a9d3ff"
          strokeWidth="1.6"
          opacity="0.7"
        />
        <g fill="none" stroke="url(#black-hole-disk)">
          <path d="M155 250A95 28 0 0 0 345 250" strokeWidth="3" />
          <path d="M110 250A140 42 0 0 0 390 250" strokeWidth="2" />
        </g>
      </svg>
      <div ref={host} className="black-hole-canvas">
        <canvas ref={canvasRef} />
      </div>
    </div>
  )
}
