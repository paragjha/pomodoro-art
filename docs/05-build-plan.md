# 05 — Build plan

Phases are ordered so that the riskiest thing (the reveal engine) gets proven
before it's wired to anything, and so the app is runnable at the end of every
phase.

Do not skip ahead. Do not start styling (see `docs/06-design-tbd.md`).

---

## Phase 0 — Scaffold

- `npm init`, add Vite as a devDependency. Nothing else in `dependencies`.
- `index.html`, `src/main.js`, `src/styles.css`, `src/tokens.css`.
- `scripts/budget.mjs`: after build, gzip `dist/assets/*` and fail if JS > 15 KB
  or CSS > 5 KB. Wire it into `npm run build`.
- `.gitignore` per `docs/04-art-pipeline.md`.

**Done when:** `npm run dev` serves a blank page, `npm run build` passes the
budget gate.

## Phase 1 — Art pipeline

- Step 0 from `docs/04-art-pipeline.md`: move masters into `art-src/`.
- `scripts/art.mjs` with `sharp`. AVIF + WebP, 1600px long edge, size gate,
  dominant color extraction, manifest generation.
- Titles lookup seeded from `docs/art-inventory.md`.

**Done when:** `npm run art` produces 50 image files plus a manifest, total
`public/art/` weight is under ~5 MB, and no single file exceeds its cap.

## Phase 2 — Timer core

- `state.js`, `timer.js`, `storage.js`.
- Timestamp-based elapsed calculation. 1s tick for repaint only.
- Phase transitions: idle → focus → break → idle, long break every 4th.
- Pause/resume with accumulated `pausedMs`. Stop = abandon.
- `visibilitychange` recompute.
- Plain unstyled timer text and buttons. Semantic HTML.

**Done when:** the timer is accurate to within 1s over a full 25 minutes with
the tab backgrounded most of that time, and survives a mid-session tab switch.

## Phase 3 — Reveal engine + lab

Build the lab **before** wiring reveals to the timer.

- `rng.js` (mulberry32 + seeded helpers), `curve.js` (stage table).
- `reveal/index.js`: canvas controller, strategy registry, `syncTo()`,
  step-and-idle transition loop, accumulative vs full-redraw handling.
- All six strategies per `docs/03-reveal-engine.md`.
- `dev/reveal-lab.html`: six-up grid, progress slider, 30% screenshot button,
  frame-time readout. Excluded from the production build.

**Done when:**
1. All six render correctly across 0→1 with no visual artifacts.
2. The 30% screenshot test passes — subject not identifiable in any of the six.
3. Transitions hold 60fps; the engine uses no CPU while idle.
4. Reloading the lab with a fixed seed reproduces identical output.

## Phase 4 — Wire it together

- `art.js`: manifest load, AVIF detection, vibe selection honouring uncollected
  preference / no-immediate-repeat / small-pool rules.
- Image fetch + `decode()` before the clock starts.
- Reveal driven by the timer through `curve.js`.
- Completion: collect artwork, persist, transition to break showing the finished
  piece.
- Abandonment discards the reveal and the seed.

**Done when:** a full session can be completed end to end and the artwork
appears in storage; an abandoned session leaves no trace.

## Phase 5 — Gallery

- `gallery.js`: collected pieces viewable full-size with title and vibe.
- Locked slots for uncollected — no thumbnail, no blur, no title.
- Per-vibe counts.
- Export/import collection as JSON.

**Done when:** the gallery reflects storage accurately and reveals nothing about
uncollected pieces, verified by reading the DOM and network tab.

## Phase 6 — Hardening

- Reduced-motion path.
- Keyboard control, focus management, `aria-live` on a per-minute node.
- `localStorage` failure handling (private mode).
- Offline: service worker caching the shell and already-fetched art. Keep it
  minimal — no Workbox.
- Lighthouse: verify LCP < 1.5s throttled, and re-run the budget gate.

**Done when:** the success criteria in `docs/01-product-spec.md` all pass.

---

## Then, and only then

Design. See `docs/06-design.md`.
