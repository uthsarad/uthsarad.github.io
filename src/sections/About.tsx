import { profile } from '@/data/profile'
import { Icon } from '@/components/ui/Icon'
import { ShinyText } from '@/components/ui/reactbits/ShinyText'
import { TopicTitle } from '@/components/ui/TopicTitle'
import { useContentEntrance } from '@/lib/scene'

const skills = [
  {
    name: 'Security & investigation',
    scene: 'security',
    icon: 'shield',
    tools: ['Ghidra', 'Digital forensics', 'Binary analysis'],
  },
  {
    name: 'Systems & tooling',
    scene: 'projects',
    icon: 'code',
    tools: ['Linux / Arch', 'Python', 'Rust', 'SQL Server', 'Git'],
  },
  {
    name: 'Data Science + AI',
    scene: 'data',
    icon: 'globe',
    tools: ['GeoPandas', 'QGIS / ArcGIS', 'MLP / CNN', 'OpenCV'],
  },
] as const

export function About({ motionEnabled, embedded = false }: { motionEnabled: boolean; embedded?: boolean }) {
  useContentEntrance(motionEnabled && !embedded)
  const Heading = embedded ? 'h2' : 'h1'
  return (
    <section
      id="about"
      className="section section-anchor about-section"
      tabIndex={-1}
      aria-labelledby="about-title"
      data-scene-section
      data-topic="About"
      data-scene="about"
    >
      <div className="container">
        <div className="about-layout">
          <div>
            {embedded && <p className="eyebrow section-index">05 / ABOUT</p>}
            <Heading id="about-title">
              <TopicTitle label="About" scene="about">
                About <ShinyText text="me." />
              </TopicTitle>
            </Heading>
            <p className="body-copy">{profile.bio}</p>
            <a
              className="text-link"
              href={profile.links.linkedin}
              target="_blank"
              rel="noreferrer"
            >
              LinkedIn <Icon name="arrow" width="16" height="16" />
            </a>
          </div>
          <div className="background-panel" data-reveal>
            <div className="panel-label">
              <span>BACKGROUND</span>
              <Icon name="code" />
            </div>
            <div className="timeline">
              <div className="timeline-item">
                <span className="timeline-dot" />
                <p className="eyebrow">MAY 2026 TO PRESENT</p>
                <h3>Data Science Intern</h3>
                <p>Sala Enterprises</p>
                <span className="muted">GIS, spatial data &amp; telemetry</span>
              </div>
              <div className="timeline-item">
                <span className="timeline-dot" />
                <p className="eyebrow">SEP 2025 TO PRESENT</p>
                <h3>Library Services Officer</h3>
                <p>British Council (BConnected)</p>
                <span className="muted">Salesforce, Koha LMS &amp; reporting</span>
              </div>
              <div className="timeline-item">
                <span className="timeline-dot" />
                <p className="eyebrow">MAY 2023 TO OCT 2025</p>
                <h3>Technical Assistant (Infrastructure)</h3>
                <p>Educational Services Network (ESN)</p>
                <span className="muted">SQL Server, web hosting &amp; L1/L2 support</span>
              </div>
              <div className="timeline-item">
                <span className="timeline-dot" />
                <p className="eyebrow">2025 TO 2027 (EXPECTED)</p>
                <h3>BSc Computer Science</h3>
                <p>Edith Cowan University</p>
                <span className="muted">Cybersecurity major</span>
              </div>
              <div className="timeline-item">
                <span className="timeline-dot" />
                <p className="eyebrow">2023 TO 2025</p>
                <h3>Associate Degree in General Studies</h3>
                <p>Keiser University (USA)</p>
                <span className="muted">4.0 CGPA · Colombo Campus</span>
              </div>
            </div>
            <div className="background-location">
              <Icon name="pin" width="17" height="17" />
              Based in Colombo, Sri Lanka
            </div>
          </div>
        </div>
        <div className="skill-grid">
          {skills.map((skill) => (
            <div
              className="skill-card"
              key={skill.name}
              data-reveal
              data-scene-section
              data-topic={skill.name}
              data-scene={skill.scene}
            >
              <div className="skill-icon">
                <Icon name={skill.icon} />
              </div>
              <h3>
                <TopicTitle label={skill.name} scene={skill.scene} />
              </h3>
              <ul className="tech-tags">
                {skill.tools.map((tool) => (
                  <li key={tool}>{tool}</li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}
