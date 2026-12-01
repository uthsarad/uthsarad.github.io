import type { ReactNode } from 'react'
import '../styles/studies.css'

type StudyId = 'megis' | 'forensics' | 'neos' | 'boundaries' | 'lookup'

const Code = ({ children }: { children: ReactNode }) => <code>{children}</code>
const External = ({
  href,
  children,
}: {
  href: string
  children: ReactNode
}) => (
  <a href={href} target="_blank" rel="noreferrer">
    {children}
  </a>
)

function Megis() {
  return (
    <StudyShell
      eyebrow="Synthetic fixture · Python / GIS"
      title="mEgis: from GPS points to geofence events"
      intro="A small, hand-authored route checks state transitions in the public mEgis tracker. It is not a vehicle trace and it does not measure fleet accuracy."
    >
      <Evidence
        label="Fixture result"
        value="4 expected events, 4 reported"
        detail="Nine samples, three scenarios, one 10-second sampling interval. Every expected transition matched in the replay."
      />
      <section>
        <h2>Question and rule</h2>
        <p>
          Does a point on the polygon boundary count as inside? The checked
          revision uses Shapely’s <Code>covers</Code> predicate, so this fixture
          predeclares an <strong>ENTER</strong> at the boundary and an{' '}
          <strong>EXIT</strong> when the next point moves outside.
        </p>
        <RouteFigure />
      </section>
      <section>
        <h2>Expected versus reported</h2>
        <div
          className="study-table-wrap"
          role="region"
          aria-label="Scrollable evidence table"
          tabIndex={0}
        >
          <table>
            <caption>
              One-to-one event comparison. Samples without a transition produce
              no event.
            </caption>
            <thead>
              <tr>
                <th>Scenario</th>
                <th>Expected</th>
                <th>Reported</th>
                <th>Result</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <th>Crossing</th>
                <td>ENTER at 10 s, EXIT at 20 s</td>
                <td>ENTER at 10 s, EXIT at 20 s</td>
                <td>Match</td>
              </tr>
              <tr>
                <th>Boundary touch</th>
                <td>ENTER at 10 s, EXIT at 20 s</td>
                <td>ENTER at 10 s, EXIT at 20 s</td>
                <td>Match</td>
              </tr>
              <tr>
                <th>Stationary outside</th>
                <td>None</td>
                <td>None</td>
                <td>Match</td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>
      <section>
        <h2>Reproduce</h2>
        <p>
          Save both downloads in one folder. In that folder, with Git available
          and a Python 3.10+ virtual environment active, run:
        </p>
        <pre>
          <code>{`python -m pip install "git+https://github.com/uthsarad/mEgis.git@fc9f675c228e8ec979cf1f5c514882b8c02b7cb1"
python replay.py`}</code>
        </pre>
        <p>
          All nine rows should end in True. A mismatch in event kind, fence,
          timestamp or expected silence produces a nonzero exit code.
        </p>
        <p className="study-links">
          <a href="/studies/route.csv" download>
            Download synthetic route CSV
          </a>
          <a href="/studies/replay.py" download>
            Download replay script
          </a>
          <External href="https://github.com/uthsarad/mEgis/tree/fc9f675c228e8ec979cf1f5c514882b8c02b7cb1">
            Inspect pinned mEgis source
          </External>
        </p>
      </section>
      <Limit>
        These are deterministic fixture results for nine authored points, not a
        claim about GPS uncertainty, real vehicles, or all polygon edge cases.
      </Limit>
      <nav className="study-links" aria-label="Related material">
        <a href="/projects/">All projects</a>
        <a href="/writing/geofence-boundaries/">Why the boundary matters</a>
      </nav>
    </StudyShell>
  )
}
function RouteFigure() {
  return (
    <figure className="route-figure">
      <img
        src="/artifacts/megis-preview.svg"
        width="400"
        height="270"
        alt="At y=1, the crossing samples visit x=-1, 1, 3. The touch samples visit -1, 0, -1. All three stationary samples are at -1."
      />
      <figcaption>
        Each row shows a separate run along the same line. Dots mark sampled
        positions, ten seconds apart. The shaded interval includes both edges.
      </figcaption>
    </figure>
  )
}
function Forensics() {
  return (
    <StudyShell
      eyebrow="Coursework · fictional illustration"
      title="Digital forensics: what a timeline supports"
      intro="CSG2305 explored reconstruction from digital artifacts. This page intentionally uses a newly authored teaching example, not an assessed disk image, submission, or incident record."
    >
      <Evidence
        label="Claim review"
        value="3 direct observations, 1 unresolved order"
        detail="The illustration labels what each record says and does not turn correlated times into a claim of attribution."
      />
      <section>
        <h2>Three neutral records</h2>
        <div
          className="study-table-wrap"
          role="region"
          aria-label="Scrollable evidence table"
          tabIndex={0}
        >
          <table>
            <caption>Fictional records with different time sources.</caption>
            <thead>
              <tr>
                <th>Artifact</th>
                <th>Observed</th>
                <th>Time source</th>
                <th>Supports</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <th>A · file metadata</th>
                <td>
                  <Code>notes.txt</Code> modified
                </td>
                <td>filesystem, 14:02:11 UTC</td>
                <td>A write was recorded.</td>
              </tr>
              <tr>
                <th>B · application log</th>
                <td>Editor closed</td>
                <td>application, 14:03:04 UTC</td>
                <td>The editor recorded a close.</td>
              </tr>
              <tr>
                <th>C · backup log</th>
                <td>Backup completed</td>
                <td>service, 14:05:00 UTC</td>
                <td>The service recorded completion.</td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>
      <section>
        <h2>What follows, and what does not</h2>
        <p>
          If the clocks agree to the second, the timestamps put the modification
          first, the editor close second, and the backup completion last. None
          identifies a person, proves intent, or establishes what content was
          present in the backup.
        </p>
        <p>
          The exact order of a write and any unsaved editor activity remains
          unresolved because metadata and logs are not a continuous account of
          activity.
        </p>
      </section>
      <Limit>
        This is a fictional, minimal teaching aid. It has no malicious files,
        executable steps, personal identifiers, or claim of a client
        investigation.
      </Limit>
      <nav className="study-links" aria-label="Related material">
        <a href="/coursework/">All coursework</a>
      </nav>
    </StudyShell>
  )
}
function Neos() {
  return (
    <StudyShell
      eyebrow="Repository configuration review · Arch Linux"
      title="NeOS: what a root snapshot is configured to cover"
      intro="This is a source-level configuration reading of the public NeOS repository, not a recovery benchmark or a claim that a VM rollback was performed."
    >
      <Evidence
        label="Configured scope"
        value="Root subvolume only"
        detail="The Snapper root configuration names / as its Btrfs subvolume. The installer mounts /home, /var/cache and /var/log as separate subvolumes."
      />
      <section>
        <h2>What the checked files say</h2>
        <p>
          At repository revision <Code>6d66510</Code>, the accepted
          Btrfs/Snapper decision sets root snapshots on <Code>/</Code>. The
          installer configuration separates <Code>/@home</Code>,{' '}
          <Code>/@cache</Code> and <Code>/@log</Code> from the root{' '}
          <Code>/@</Code> subvolume.
        </p>
        <p>
          That makes the configuration boundary concrete: a root snapshot is
          configured around the root subvolume, while those separately mounted
          paths are not within that root snapshot’s scope.
        </p>
      </section>
      <section>
        <h2>What remains untested here</h2>
        <p>
          No recovery attempt, boot timing, Plasma session result, or checksum
          restoration is reported. Demonstrating that would require a pinned
          build and a disposable VM run using NeOS’s documented recovery path,
          rather than a hypervisor revert.
        </p>
        <p className="study-links">
          <External href="https://github.com/uthsarad/NeOS/tree/6d665107121e836e1b0584e26fade425f85c869a">
            Inspect pinned NeOS repository
          </External>
          <External href="https://github.com/uthsarad/NeOS/blob/6d665107121e836e1b0584e26fade425f85c869a/docs/decisions/0002-btrfs-snapper.md">
            Read the Btrfs/Snapper decision
          </External>
        </p>
      </section>
      <Limit>
        Configuration is evidence of intended scope, not proof of a successful
        restore, compatibility guarantee, or protection for user data outside
        the root subvolume.
      </Limit>
      <nav className="study-links" aria-label="Related material">
        <a href="/projects/">All projects</a>
      </nav>
    </StudyShell>
  )
}
function Boundaries() {
  return (
    <StudyShell
      eyebrow="Technical note · mEgis"
      title="Why a geofence boundary changes the event count"
      intro="One predicate choice can alter the event table even when the route drawing looks unchanged."
    >
      <section>
        <h2>Input</h2>
        <p>
          A synthetic point moves from outside a square to exactly its edge,
          then back outside. With a strict interior test, the edge point is
          outside and no transition occurs. With the checked mEgis{' '}
          <Code>covers</Code> rule, the edge point is inside.
        </p>
      </section>
      <section>
        <h2>Decision and evidence</h2>
        <p>
          The tracker calls <Code>polygon.covers(point)</Code>. The downloadable
          fixture therefore predicts ENTER at the edge sample and EXIT at the
          next outside sample. The replay reports both transitions.
        </p>
      </section>
      <Limit>
        This only explains a named library predicate on a toy polygon. It does
        not choose the right operational boundary policy for every use case.
      </Limit>
      <nav className="study-links" aria-label="Related material">
        <a href="/projects/megis/">Inspect the route and replay</a>
        <a href="/writing/">All technical notes</a>
      </nav>
    </StudyShell>
  )
}
function Lookup() {
  return (
    <StudyShell
      eyebrow="Technical note · renderer asset check"
      title="Checking a smaller lookup table without guessing"
      intro="A compact binary asset can still be inspectable when its loader establishes its format and a digest identifies its exact bytes."
    >
      <section>
        <h2>Input</h2>
        <p>
          The portfolio loads <Code>deflection.dat</Code> as a little-endian{' '}
          <Code>Uint16Array</Code>. Its first two unsigned 16-bit integers are
          read as texture width and height, and the remaining values are passed
          to a two-channel half-float WebGL texture.
        </p>
      </section>
      <section>
        <h2>Evidence</h2>
        <p>
          The checked asset is 1,048,580 bytes and has SHA-256{' '}
          <Code>
            72099c7878a75e9cb295dd0041d52978114cd56455ef23058ce3761d26a8749b
          </Code>
          . Its byte count fits a 512 × 512 RG half-float texture plus two
          header values: <Code>(512 × 512 × 2 + 2) × 2</Code>.
        </p>
      </section>
      <section>
        <h2>Limitation</h2>
        <p>
          This verifies a loader-format and byte-size relationship, not rendered
          visual correctness or physical accuracy. A rendering comparison still
          needs a controlled browser capture.
        </p>
      </section>
      <nav className="study-links" aria-label="Related material">
        <a href="/black-hole/deflection.dat">Inspect the texture file</a>
        <a href="/writing/">All technical notes</a>
      </nav>
    </StudyShell>
  )
}
function StudyShell({
  eyebrow,
  title,
  intro,
  children,
}: {
  eyebrow: string
  title: string
  intro: string
  children: ReactNode
}) {
  return (
    <article className="study">
      <header>
        <p className="study-eyebrow">{eyebrow}</p>
        <h1>{title}</h1>
        <p className="study-intro">{intro}</p>
      </header>
      {children}
    </article>
  )
}
function Evidence({
  label,
  value,
  detail,
}: {
  label: string
  value: string
  detail: string
}) {
  return (
    <aside className="study-evidence">
      <p>{label}</p>
      <strong>{value}</strong>
      <span>{detail}</span>
    </aside>
  )
}
function Limit({ children }: { children: ReactNode }) {
  return (
    <aside className="study-limit">
      <strong>Limit</strong>
      <p>{children}</p>
    </aside>
  )
}
export function Study({ id }: { id: StudyId }) {
  return {
    megis: <Megis />,
    forensics: <Forensics />,
    neos: <Neos />,
    boundaries: <Boundaries />,
    lookup: <Lookup />,
  }[id]
}
export default Study
