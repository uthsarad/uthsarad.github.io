import { useEffect, useRef, useState } from 'react'
import type { PageId } from '@/lib/pages'
import type { SectionId } from '@/data/sections'
import type { SceneId } from '@/lib/scene'
import type { createPhysicalBlackHoleRenderer } from '@/lib/blackHolePhysical/webgl'
import type { Camera } from '@/lib/blackHolePhysical/voyage'
import { scheduleDecorativeStartup } from '@/lib/decorative-startup'
import { DISC_TIME_SCALE } from '@/lib/blackHolePhysical/motion'
import '@/styles/black-hole.css'

type Renderer = ReturnType<typeof createPhysicalBlackHoleRenderer>
const assetBase = `${import.meta.env.BASE_URL}black-hole/`

/** Persistent, decorative Schwarzschild beam tracer. The page scroll flies the observer around the hole. */
export function BlackHole({ page, scene, enabled, section }: {
  page: PageId
  scene: SceneId
  section?: SectionId
  enabled: boolean
}) {
  const rootRef = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const cameraRef = useRef<Camera | null>(null)
  const [ready, setReady] = useState(false)
  const [reducedMotion, setReducedMotion] = useState(true)
  const [saveData, setSaveData] = useState(false)

  useEffect(() => {
    const query = window.matchMedia('(prefers-reduced-motion: reduce)')
    const update = () => setReducedMotion(query.matches)
    update()
    query.addEventListener('change', update)
    return () => query.removeEventListener('change', update)
  }, [])

  useEffect(() => {
    const connection = (
      navigator as Navigator & {
        connection?: {
          saveData?: boolean
          addEventListener?: (type: string, listener: () => void) => void
          removeEventListener?: (type: string, listener: () => void) => void
        }
      }
    ).connection
    if (!connection) return
    const update = () => setSaveData(connection.saveData === true)
    update()
    connection.addEventListener?.('change', update)
    return () => connection.removeEventListener?.('change', update)
  }, [])

  const [requiresConsent, setRequiresConsent] = useState<boolean | null>(null)
  const [optedIn, setOptedIn] = useState(false)
  useEffect(() => {
    const query = window.matchMedia('(max-width: 700px), (pointer: coarse)')
    const update = () => setRequiresConsent(query.matches)
    update()
    query.addEventListener('change', update)
    return () => query.removeEventListener('change', update)
  }, [])
  const allowed = enabled && !reducedMotion && !saveData
  const animate = allowed && (requiresConsent === false || (requiresConsent === true && optedIn))

  // Decorative voyage code loads after motion restoration and the first content paint.
  useEffect(() => {
    const root = rootRef.current
    if (!root || !animate) return
    let disposed = false
    let stop: (() => void) | undefined
    const cancelStartup = scheduleDecorativeStartup(() => {
      void import('@/lib/blackHolePhysical/voyage').then(({ startVoyage }) => {
        if (!disposed) stop = startVoyage(root, () => cameraRef.current)
      }).catch(() => {
        // Navigation and the static black hole remain usable if this optional chunk fails.
      })
    })
    return () => {
      disposed = true
      cancelStartup()
      stop?.()
    }
  }, [animate])

  useEffect(() => {
    const canvas = canvasRef.current
    const root = rootRef.current
    setReady(false)
    if (!canvas || !root || !animate) return

    let disposed = false
    let generation = 0
    let renderer: Renderer | null = null
    let loading = false
    let failed = false
    let startupAllowed = false
    const resize = () => {
      if (!renderer || disposed) return
      try {
        renderer.setSize(root.clientWidth, root.clientHeight, 1)
      } catch {
        renderer.dispose()
        renderer = null
        cameraRef.current = null
        failed = true
        setReady(false)
      }
    }
    const initialize = async () => {
      if (!startupAllowed || disposed || loading || renderer || document.hidden || failed) return
      loading = true
      const current = ++generation
      let candidate: Renderer | null = null
      try {
        const [{ createPhysicalBlackHoleRenderer }, { BlackHolePhysicalModel }] = await Promise.all([
          import('@/lib/blackHolePhysical/webgl'),
          import('@/lib/blackHolePhysical/model'),
        ])
        if (disposed || generation !== current) return
        const model = new BlackHolePhysicalModel()
        // Original physical temperature, opacity, density and lensing equations are unchanged.
        model.startRadius.setIndex(850)
        candidate = createPhysicalBlackHoleRenderer(canvas, {
          assetBase,
          model,
          exposure: model.exposure.getValue(),
          dprCap: 1,
          maxDimension: window.innerWidth < 700 ? 760 : 1280,
          maxFps: window.innerWidth < 700 ? 20 : 30,
          // Measured against updateOrbit and the actual generated particle rings.
          timeScale: DISC_TIME_SCALE,
        })
        renderer = candidate
        resize()
        await candidate.loadAll()
        if (disposed || current !== generation || renderer !== candidate) {
          candidate.dispose()
          return
        }
        candidate.renderOnce()
        cameraRef.current = model as unknown as Camera
        setReady(true)
        candidate.setRunning(!document.hidden)
      } catch {
        candidate?.dispose()
        if (!disposed && current === generation) {
          renderer = null
          cameraRef.current = null
          failed = true
          setReady(false)
        }
      } finally {
        if (current === generation) loading = false
      }
    }
    const visibility = () => {
      if (renderer) renderer.setRunning(!document.hidden)
      else if (startupAllowed) void initialize()
    }
    const contextLost = (event: Event) => {
      event.preventDefault()
      generation += 1
      loading = false
      failed = true
      renderer?.dispose()
      renderer = null
      cameraRef.current = null
      setReady(false)
    }
    const contextRestored = () => {
      failed = false
      void initialize()
    }
    const observer = new ResizeObserver(resize)
    observer.observe(root)
    document.addEventListener('visibilitychange', visibility)
    canvas.addEventListener('webglcontextlost', contextLost)
    canvas.addEventListener('webglcontextrestored', contextRestored)
    // A late hydration must not start GPU probes before readable content has painted.
    // Resume later in the same document yields frames but adds no further artificial wait.
    const cancelStartup = scheduleDecorativeStartup(() => {
      startupAllowed = true
      void initialize()
    })
    return () => {
      disposed = true
      cancelStartup()
      generation += 1
      observer.disconnect()
      document.removeEventListener('visibilitychange', visibility)
      canvas.removeEventListener('webglcontextlost', contextLost)
      canvas.removeEventListener('webglcontextrestored', contextRestored)
      renderer?.dispose()
      renderer = null
      cameraRef.current = null
    }
  }, [animate])

  return (
    <>
      {requiresConsent && allowed && (
        <button
          type="button"
          className="ambient-motion-control"
          aria-pressed={optedIn}
          onClick={() => setOptedIn((value) => !value)}
        >
          Background animation
        </button>
      )}
      <div className="ambient-background" data-section={section} aria-hidden="true">
        <div
          ref={rootRef}
          className="black-hole"
          data-page={page}
          data-scene={scene}
          data-ready={ready}
          data-motion={animate}
          aria-hidden="true"
        >
          <div className="black-hole__visual">
            <img className="black-hole__fallback" src={`${assetBase}preview-blue.jpg`} alt="" decoding="async" />
            <canvas ref={canvasRef} className="black-hole__canvas" />
          </div>
        </div>
      </div>
    </>
  )
}
