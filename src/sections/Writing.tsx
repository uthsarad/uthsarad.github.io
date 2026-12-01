import { pages } from '@/lib/pages'

export function Writing() {
  return (
    <section className="section container" aria-labelledby="writing-title">
      <p className="eyebrow section-index">Writing</p>
      <h1 id="writing-title">Technical notes.</h1>
      <p className="page-description">Two small engineering decisions you can check against the source.</p>
      <dl className="proof-list">
        <div><dt>Python / GIS</dt><dd><h2><a href={pages.boundaries.href}>When a GPS point lands on the fence</a></h2><p>Use the same three samples to compare two definitions of “inside.”</p></dd></div>
        <div><dt>WebGL / storage</dt><dd><h2><a href={pages.lookup.href}>Inside a smaller lookup table</a></h2><p>Use the texture dimensions and file digest to check what the renderer downloads.</p></dd></div>
      </dl>
      <a className="text-link" href="/#projects">Back to selected work</a>
    </section>
  )
}
