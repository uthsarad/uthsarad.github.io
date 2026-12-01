import { profile } from '@/data/profile'
import { Icon } from '@/components/ui/Icon'

export function Hero() {
  return (
    <section id="hero" className="hero section-anchor" tabIndex={-1} aria-labelledby="hero-title"
      data-scene-section data-topic="Portfolio" data-scene="home">
      <div className="hero-grid" aria-hidden="true" />
      <div className="container"><div className="hero-layout evidence-intro"><div className="hero-copy">
        <p className="eyebrow section-index">Uthsara Dahanaike / Colombo, Sri Lanka</p>
        <h1 id="hero-title">I build Python tools for geospatial data and investigate digital evidence.</h1>
        <p className="hero-description">I’m a Computer Science undergraduate majoring in cybersecurity at Edith Cowan University and a Data Science Intern working with GIS data at Sala Enterprises.</p>
        <div className="button-row">
          <a className="button button-primary" href="/#projects">View selected work <Icon name="down" width="17" height="17" /></a>
          {profile.resume && <a className="button button-secondary" href={profile.resume.href} download={profile.resume.filename}>Download résumé (PDF, 2 pages) <Icon name="download" width="17" height="17" /></a>}
        </div>
      </div></div></div>
    </section>
  )
}
