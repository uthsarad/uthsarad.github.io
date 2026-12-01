import { useEffect, useState } from 'react'
import { useReducedMotion } from './lib/motion'
import { Navigation } from './components/ui/Navigation'
import { Footer } from './components/ui/Footer'
import { AmbientBackground } from './components/ui/AmbientBackground'
import { pages } from './lib/pages'
import { PageContent } from './lib/page-content'
import { usePageNavigation } from './lib/navigation'
import { useScene } from './lib/scene'
import { profile } from './data/profile'
import { sceneFavicon } from './lib/branding'

const motionKey = 'portfolio:motion-paused'

function readMotionPreference() {
  try {
    return localStorage.getItem(motionKey) === 'true'
  } catch {
    return false
  }
}

export default function App({
  initialPath = typeof window === 'undefined' ? '/' : window.location.pathname,
}: {
  initialPath?: string
}) {
  const reduceMotion = useReducedMotion()
  // Match the generated HTML, then restore browser preferences after hydration.
  const [paused, setPaused] = useState(false)
  const motionEnabled = !reduceMotion && !paused
  const { page, pending, navigate } = usePageNavigation(initialPath, motionEnabled)
  const scene = useScene(page)

  function toggleMotion() {
    const next = !paused
    setPaused(next)
    try {
      localStorage.setItem(motionKey, String(next))
    } catch {
      /* The switch still works when browser storage is unavailable. */
    }
  }

  useEffect(() => {
    // Restore before enabling decorative renderers, not in a deferred transition.
    const restore = () => setPaused(readMotionPreference())
    restore()
    const changed = (event: StorageEvent) => {
      if (event.key === motionKey) restore()
    }
    // Full-page navigation can restore a previous document from the back/forward cache.
    window.addEventListener('pageshow', restore)
    window.addEventListener('storage', changed)
    return () => {
      window.removeEventListener('pageshow', restore)
      window.removeEventListener('storage', changed)
    }
  }, [])

  useEffect(() => {
    document
      .querySelector<HTMLLinkElement>('#portfolio-favicon')
      ?.setAttribute('href', sceneFavicon(scene.scene))
  }, [scene.scene])

  useEffect(() => {
    if (!page) {
      document.title = `Page not found | ${profile.name}`
      return
    }
    // The direct production document already contains its full metadata.
    const canonical = document.querySelector<HTMLLinkElement>('link[rel="canonical"]')
    if (!import.meta.env.DEV && canonical?.href === 'https://uthsarad.github.io' + pages[page].href) return
    let current = true
    void import('./lib/route-metadata').then(({ applyMetadata }) => {
      if (current) applyMetadata(page)
    }).catch(() => { if (current) document.title = `${pages[page].label} | ${profile.name}` })
    return () => { current = false }
  }, [page])

  useEffect(() => {
    // The first hydration render matches the HTML. Keep the early preference
    // script's pause in place until browser state has finished restoring.
    const allowed =
      motionEnabled &&
      !readMotionPreference() &&
      !window.matchMedia('(prefers-reduced-motion: reduce)').matches
    document.documentElement.dataset.motion = allowed ? 'on' : 'off'
    return () => {
      delete document.documentElement.dataset.motion
    }
  }, [motionEnabled])

  return (
    <div className="site-shell" id="top" {...scene.handlers} onClick={navigate}>
      <AmbientBackground
        page={page ?? 'home'}
        scene={scene.scene}
        motionEnabled={motionEnabled}
        section={scene.section}
      />
      <a className="skip-link" href="#main">
        Skip to content
      </a>
      <Navigation
        section={scene.section}
        progressRef={scene.progressRef}
        motionEnabled={motionEnabled}
        motionLocked={Boolean(reduceMotion)}
        onToggleMotion={toggleMotion}
      />
      <main
        id="main"
        className={'page page-' + (page ?? 'not-found')}
        tabIndex={-1}
        aria-busy={pending || undefined}
      >
        <PageContent page={page} motionEnabled={motionEnabled} />
      </main>
      <Footer
        page={page}
        motionEnabled={motionEnabled}
        motionLocked={Boolean(reduceMotion)}
        onToggleMotion={toggleMotion}
      />
    </div>
  )
}
