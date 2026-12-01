import { useContentEntrance } from '@/lib/scene'

export function About({ motionEnabled, embedded = false }: { motionEnabled: boolean; embedded?: boolean }) {
  useContentEntrance(motionEnabled && !embedded)
  const Heading = embedded ? 'h2' : 'h1'
  return (
    <section id="about" className="section section-anchor about-section" tabIndex={-1}
      aria-labelledby="about-title" data-scene-section data-topic="About" data-scene="about">
      <div className="container evidence-about">
        <div><p className="eyebrow section-index">{embedded ? '05 / ' : ''}About</p><Heading id="about-title">How I read a record.</Heading></div>
        <div>
          <p className="body-copy">A GPS point on a boundary can change the number of trips a report counts. A timestamp can tell me when a file changed without telling me who changed it. In both cases, I want to know where the record ends and my interpretation begins.</p>
          <p className="body-copy">I study cybersecurity in Colombo and work with spatial data. Beyond my own projects, I assisted in development of GeoSpine, which georeferences historical maps, and Visora, an enterprise digital signage platform.</p>
          {!embedded && <a className="text-link" href="/#experience">Experience and education</a>}
        </div>
      </div>
    </section>
  )
}
