import { Hero } from './Hero'
import { About } from './About'
import { Contact } from './Contact'
import { useContentEntrance } from '@/lib/scene'
import { studyLinks } from '@/data/sections'

const studies = [
  { id: 'megis', area: 'Geospatial / Python', title: 'mEgis: counting crossings', detail: 'Follow a synthetic GPS route through a geofence and compare its crossing events with the expected ones.', image: '/artifacts/megis-preview.svg', alt: 'Synthetic GPS route plotted against a geofence' },
  { id: 'forensics', area: 'Security / Coursework', title: 'Reconstructing a timeline', detail: 'Read three synthetic artifacts in timestamp order and distinguish what the records show from what they only suggest.', image: '/artifacts/forensics-preview.svg', alt: 'Timeline of the synthetic forensic records' },
  { id: 'neos', area: 'Systems / Linux', title: 'NeOS: snapshot configuration', detail: 'Inspect the configuration behind the Arch Linux desktop and see what it can establish about recovery.', image: '/artifacts/neos-preview.svg', alt: 'Excerpt from the NeOS configuration' },
]
const skills = [
  ['Languages', 'Python', 'Read the mEgis crossing example', '/projects/megis/'],
  ['Defensive security', 'Forensic timeline analysis', 'Trace a finding back to its artifact', '/coursework/forensics/'],
  ['Geospatial data', 'GeoPandas and geofences', 'Compare the boundary rules', '/writing/geofence-boundaries/'],
  ['Tools and systems', 'Linux and Shell', 'Inspect the NeOS configuration', '/projects/neos/'],
]
const experience = [
  ['May 2026 to present', 'Data Science Intern', 'Sala Enterprises', 'I evaluate GPS trackers and fuel sensors for fleet integrations and produce maps from spatial datasets.'],
  ['Sep 2025 to present', 'Library Services Officer', 'BConnected, British Council', 'I resolve discrepancies in Salesforce and Koha records and compile service metrics for management reports.'],
  ['May 2023 to Oct 2025', 'Technical Assistant (Infrastructure)', 'Educational Services Network', 'I reconciled transaction records against SQL Server tables and implemented automated backups.'],
  ['2025 to 2027 (expected)', 'BSc Computer Science', 'Edith Cowan University', 'Cybersecurity major, Colombo Campus.'],
  ['2023 to 2025', 'Associate Degree in General Studies', 'Keiser University', 'Graduated with a 4.0 CGPA, Colombo Campus.'],
]

export function Home({ motionEnabled }: { motionEnabled: boolean }) {
  useContentEntrance(motionEnabled)
  return <>
    <Hero />
    <section id="projects" className="section section-anchor evidence-section" tabIndex={-1} aria-labelledby="projects-title" data-scene-section data-topic="Selected work" data-scene="projects">
      <div className="container">
        <p className="eyebrow section-index">02 / Projects</p><h2 id="projects-title">Selected work.</h2>
        <div className="study-cards">{studies.map(s => <article key={s.id} id={s.id === 'forensics' ? 'coursework' : undefined} tabIndex={s.id === 'forensics' ? -1 : undefined}>
          <img src={s.image} width="640" height="360" loading="lazy" alt={s.alt} />
          <div><p className="eyebrow">{s.area}</p><h3>{s.title}</h3><p>{s.detail}</p>
          <a className="text-link" href={studyLinks[s.id]}>Read case study<span className="sr-only">: {s.title}</span></a></div>
        </article>)}</div>
        <div className="directory-links"><a href="/projects/">All projects</a><a href="/coursework/">All coursework</a></div>
      </div>
    </section>
    <section id="skills" className="section section-anchor evidence-section" tabIndex={-1} aria-labelledby="skills-title" data-scene-section data-topic="Skills" data-scene="security">
      <div className="container"><p className="eyebrow section-index" id="interests" tabIndex={-1}>03 / Skills</p><h2 id="skills-title">Skills in practice.</h2>
        <dl className="proof-list">{skills.map(([group, name, label, href]) => <div key={group}><dt>{group}</dt><dd><strong>{name}</strong><a href={href}>{label}</a></dd></div>)}</dl>
        <aside className="field-notes"><h3><a href="/writing/">Field notes</a></h3><a href="/writing/geofence-boundaries/">Why a geofence boundary changes the event count</a><a href="/writing/lookup-tables/">Checking the black hole renderer’s lookup tables</a></aside>
      </div>
    </section>
    <section id="experience" className="section section-anchor evidence-section" tabIndex={-1} aria-labelledby="experience-title" data-scene-section data-topic="Experience" data-scene="about">
      <div className="container"><p className="eyebrow section-index">04 / Background</p><h2 id="experience-title">Experience &amp; education.</h2>
        <ol className="role-list">{experience.map(([dates, role, org, summary]) => <li key={role}><span>{dates}</span><div><h3>{role}</h3><p className="role-org">{org}</p><p>{summary}</p></div></li>)}</ol>
      </div>
    </section>
    <About motionEnabled={motionEnabled} embedded /><Contact embedded />
  </>
}
