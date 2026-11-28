# Uthsara Dahanaike · Portfolio

Personal portfolio for cybersecurity, data science, AI, and systems work. Live at [uthsarad.github.io](https://uthsarad.github.io).

## Highlights

- **Single-flow landing page** covering Introduction, Interests, Projects, Coursework, About, and Contact, with prerendered standalone routes (`/projects/`, `/coursework/`, `/about/`, `/contact/`) for direct links and no-JavaScript readability.
- **Physically based WebGL2 black hole background** (derived from Eric Bruneton's Schwarzschild beam tracer) with gravitational lensing, Doppler-shifted accretion disc, scroll-linked camera drift, reduced-motion / pause-switch support, and static fallback.
- **Accessible navigation & filters** using a native `<dialog>` drawer, focus restoration, keyboard-navigable interest tabs, and composable category + lifecycle filters.
- **Static prerendering & automated verification** via `scripts/build-pages.mjs` and GitHub Actions (HTML/JS gzip budgets, metadata, canonicals, sitemap, content contracts, startup timing, cancellation, and motion rate tests).

## Stack

- React 18, TypeScript, Vite 6, custom CSS
- WebGL2 + GLSL shaders
- Node built-in test runner (`node --test`)
- Deployed statically via GitHub Pages

## Development

Requires Node.js 22+ and npm.

```sh
npm ci
npm run dev -- --host 127.0.0.1 --port 5173 --strictPort
```

### Build & Checks

```sh
npm run build
npm run check:pages
npm run check:content
npm run check:startup
npm run check:cancellation
npm run check:motion
npm run preview
```

## Resume

Place an approved PDF at `public/resume.pdf` and rebuild. Vite verifies the `%PDF-` header at build time and enables native downloads across the Hero, Drawer, and Contact sections.

## Third-Party Notices

Attribution and licenses for shaders and UI components are documented in [THIRD_PARTY_NOTICES.md](./THIRD_PARTY_NOTICES.md) and `public/licenses/`.
