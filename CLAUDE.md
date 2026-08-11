# Pomodoro Art — Claude Code operating instructions

A Pomodoro timer where each focus session gradually reveals a piece of art.
Finish a session, the artwork is yours and joins your collection.

Read the docs in `docs/` in order before writing code. They are the spec.

---

## Non-negotiable constraints

1. **Zero runtime dependencies.** No React, no GSAP, no animation libraries.
   Vanilla JS + CSS. Vite is allowed as a build tool only (dev-time).
2. **Performance budget** (enforce it, don't drift):
   - JS bundle ≤ 15 KB gzipped
   - CSS ≤ 5 KB gzipped
   - Initial page weight excluding artwork ≤ 40 KB
   - Any single artwork file ≤ 250 KB
   - LCP < 1.5s on a throttled 4G profile
3. **One artwork loads per session.** Never ship or preload all 25.
4. **Do not run `requestAnimationFrame` continuously.** The reveal advances in
   discrete steps with short eased transitions, then goes idle. A 25-minute
   session must not peg the CPU. See `docs/03-reveal-engine.md`. The one
   scoped exception is the music waveform visualizer (`docs/06-design.md`),
   which runs rAF only while audio is actively playing and stops the instant
   it isn't — it does not apply to the reveal engine itself.
5. **Deterministic reveals.** Given `(artworkId, sessionSeed)`, the reveal must
   reproduce identically after a reload. Seeded PRNG, no bare `Math.random()`
   in render paths.
6. **No backend.** Static site. State lives in `localStorage`.

## Design

Decided — see `docs/06-design.md` for the full spec (full-bleed art,
centered-to-pill chrome morph, glassmorphism, ambient music, title reveal on
completion). The one rule that still holds from the placeholder phase:

- Every visual value goes in `src/tokens.css` as a CSS custom property.
  **No hardcoded colors, radii, spacing, or fonts anywhere else in the
  codebase.** Restyling must stay a one-file change.

Music was explicitly out of scope in `docs/01-product-spec.md`'s original
v1 list — that's been reversed by direct instruction; see `docs/06-design.md`
Music section for the scoped implementation (generated ambient loops, plays
only during active focus, native `<audio>` + Web Audio, zero new
dependencies).

## Code conventions

- ES modules, `.js`, no TypeScript, no JSX.
- Small pure functions. No classes unless there's real state to hold
  (the reveal strategies are the exception — they hold canvas state).
- No comments that restate the code. Comment only non-obvious *why*.
- Keep each reveal strategy in its own file behind the shared interface.
  Adding a 7th reveal must not require touching the other six.

## Commands

```
npm install       # one-time
npm run dev       # local dev server
npm run build     # static output to dist/
npm run art       # art pipeline: art-src/*.png -> public/art/* + manifest
npm run budget    # fails if bundle exceeds the perf budget
```

## Current state

- All 7 build-plan phases are complete (scaffold through hardening) — see
  `docs/05-build-plan.md`. The app is fully functional end to end.
- Now implementing the decided design (`docs/06-design.md`): full-bleed
  layout, chrome morph, ambient music, session-length presets, title reveal.
