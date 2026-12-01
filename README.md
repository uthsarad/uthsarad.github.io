# Uthsara Dahanaike · Portfolio

Personal portfolio for cybersecurity, data science, AI, and systems work. Live at [uthsarad.github.io](https://uthsarad.github.io).

## Highlights

- **Three featured studies:** replay a synthetic route against pinned mEgis code, inspect a fictional forensic timeline, or check what the NeOS snapshot configuration actually covers. Full catalogs remain at `/projects/` and `/coursework/`. The two shorter engineering notes live at `/writing/`.
- **Evidence-led homepage:** project links, skills backed by worked examples, experience, education, collaboration credits, contact, and a downloadable two-page résumé. Eleven routes ship as complete HTML and the previous home anchors still resolve.
- The black hole starts as a static image. Small screens and coarse pointers require an explicit opt-in for WebGL. Reduced motion, data saver, and a saved pause preference suppress the renderer. Binary lookup tables carry content-derived cache keys.
- Desktop section links and the mobile drawer support keyboard navigation. Native links and a disclosure work without JavaScript. Category and lifecycle filters live in the project and coursework directories.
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

For the browser smoke test, start the production preview, point `PLAYWRIGHT_MODULE` at an installed Playwright module and `PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH` at Chrome if needed, then run `node scripts/check-portfolio-browser.mjs --url http://127.0.0.1:4173`. It measures five cold mobile visits per route and checks keyboard navigation, a no-JavaScript study visit, and Back. These are lab results, not field Core Web Vitals.

## Resume

Place an approved PDF at `public/resume.pdf` and rebuild. Vite verifies the `%PDF-` header at build time and enables native downloads across the Hero, Drawer, and Contact sections.

## Third-Party Notices

Attribution and licenses for shaders and UI components are documented in [THIRD_PARTY_NOTICES.md](./THIRD_PARTY_NOTICES.md) and `public/licenses/`.
