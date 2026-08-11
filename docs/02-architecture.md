# 02 — Architecture

## Stack decision

**Vanilla JS + CSS, built with Vite, deployed as static files.**

Why not a framework: this app has one screen, a handful of state transitions,
and its performance-critical path is a canvas renderer. React would add ~45 KB
gzipped and a reconciliation layer to manage roughly six pieces of state. The
reveal engine talks directly to a canvas and never touches the DOM per frame,
so there is nothing for a virtual DOM to help with.

Zero runtime dependencies. Vite is dev/build only.

## File layout

```
index.html
src/
  main.js              app entry, wiring only
  state.js             single state object + subscribe()
  timer.js             timestamp-based clock
  curve.js             time fraction -> reveal fraction
  rng.js               seeded PRNG (mulberry32) + seeded helpers
  art.js               manifest loading, artwork selection
  storage.js           localStorage read/write, schema versioning
  gallery.js           collection view
  ui.js                DOM refs, render of timer text + controls
  tokens.css           ALL visual values (placeholders — see CLAUDE.md)
  styles.css           layout only, consumes tokens
  reveal/
    index.js           canvas controller + strategy registry
    diffusion.js       Serene
    paint-removal.js   Bold
    fragments.js       Surreal
    pixelate.js        Minimal
    noise.js           Cosmic
    organic-mask.js    Lush
scripts/
  art.mjs              art pipeline (build-time, sharp)
  budget.mjs           bundle size gate
public/
  art/                 optimized output (generated, gitignore)
  art-manifest.json    generated
art-src/               PNG masters (gitignore — large)
docs/
```

## State model

One plain object, one `subscribe()`. No store library.

```js
{
  phase:        'idle' | 'focus' | 'paused' | 'break' | 'complete',
  vibe:         'serene' | ... | null,
  artworkId:    string | null,
  sessionSeed:  number | null,
  startedAt:    number | null,   // epoch ms
  pausedMs:     number,          // accumulated
  pausedAt:     number | null,
  focusCount:   number,          // for long-break cadence
  collection:   { [artworkId]: { collectedAt: number, count: number } }
}
```

Derived, never stored: `elapsedMs`, `timeFraction`, `revealFraction`.
Compute them on read. Storing derived values is how these apps drift.

## Timer: use timestamps, not counters

**Do not** accumulate elapsed time in a `setInterval` callback. Background tabs
throttle timers to ≥1s (often much worse), and the count will drift badly over
25 minutes.

```js
elapsedMs = Date.now() - startedAt - pausedMs - (pausedAt ? Date.now() - pausedAt : 0)
```

- A `setInterval` at 1000ms exists only to trigger a re-read and repaint of the
  timer text. It never adds to a counter.
- On `visibilitychange` → visible: recompute immediately and force a reveal
  sync, because steps were likely missed while hidden.
- The reveal must be able to jump forward multiple steps at once without
  animating each one (see reveal engine: `syncTo(progress, { animate: false })`).

## Persistence

`localStorage`, one key, versioned so the schema can migrate:

```js
// key: 'pomodoro-art:v1'
{
  version: 1,
  collection: { [artworkId]: { collectedAt, count } },
  settings: { focusMin: 25, shortBreakMin: 5, longBreakMin: 15, reducedMotion: null },
  lastSeen: { [vibe]: artworkId }
}
```

Rules:
- Wrap all access in try/catch. Private-mode browsers throw on write.
- If parse fails or version is unknown, start fresh rather than crash.
- **Do not persist in-flight session state.** An interrupted session is
  abandoned by design (`docs/01-product-spec.md`).
- Export/import: serialize the same object to a downloadable JSON file.

## Artwork loading

- Fetch `art-manifest.json` on boot (small, ~4 KB).
- Select the artwork, then fetch **only that image**.
- `<picture>`-style negotiation is not needed since we draw to canvas — instead
  feature-detect AVIF once and pick the URL, falling back to WebP.
- Decode before starting the reveal: `await img.decode()`, so step 0 doesn't
  stall on decode.
- Show a neutral loading state while fetching. Do not start the clock until the
  image is decoded, or the user loses focus time to a network hiccup.

## Accessibility

- Honour `prefers-reduced-motion: reduce` → reveal jumps between steps with no
  eased transition. The reveal itself is content, so it still progresses.
- Timer must be announced to screen readers at coarse intervals only
  (`aria-live="polite"` on a node updated each minute, not each second).
- Full keyboard control for start/pause/stop.
- The artwork needs a real `alt`/description once collected — the manifest
  carries `title`, use it. Before collection, describe it as not yet revealed.
