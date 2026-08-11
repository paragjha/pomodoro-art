# 03 — Reveal engine

The heart of the product. Six mechanisms, one canvas, one interface.

## The governing rule: no early spoilers

At low progress the viewer must not be able to tell whether the piece is a
landscape, a portrait, or an abstract. This rule already eliminated several
otherwise-pretty ideas (fog clearing, photo developing, seed-growing-into-tree)
because they telegraph composition immediately.

Every mechanism below reveals **pixels or forms in an order uncorrelated with
the subject**. When in doubt, randomize harder.

Test: screenshot each mechanism at 30% and ask someone what the picture is. If
they can name the subject, the mechanism is wrong.

## Shared architecture

One `<canvas>`. Six strategy modules. No per-fragment DOM elements — a 24×24
fragment grid as divs is 576 nodes and it will jank; canvas `drawImage` will
not.

```js
// every strategy exports this shape
export default {
  id: 'diffusion',
  init({ ctx, img, w, h, rng }) -> state,   // precompute, draw progress 0
  draw(state, progress),                    // render at progress 0..1
  accumulative: true                        // see below
}
```

### Accumulative vs full-redraw

Most mechanisms only ever *add* revealed area. Those set
`accumulative: true` and must **never clear the canvas** — they draw only the
delta since the last call. This is the main reason this engine is cheap.

`pixelate` and `noise` are full-redraw (`accumulative: false`) because their
entire surface changes at each level. They compensate by rendering at reduced
resolution — see below.

### Stepping, not animating

A 25-minute session at 60fps would be 90,000 frames to reveal one image. Absurd.

Instead:

- The reveal has **N discrete steps** (default 60 — roughly one per 25 seconds).
- On a step boundary, animate from the previous progress to the new progress
  over ~700ms using `requestAnimationFrame`, then **cancel the loop and idle.**
- Between steps, zero CPU. No rAF, no timers beyond the 1s clock tick.

```js
controller.syncTo(progress, { animate: true })   // normal step
controller.syncTo(progress, { animate: false })  // after tab was hidden, or reload
```

If `prefers-reduced-motion: reduce`, always `animate: false`.

## Determinism

All randomness comes from a seeded PRNG (`mulberry32`, ~5 lines) seeded with
`hash(artworkId) ^ sessionSeed`. Same inputs → identical reveal, so a reload
mid-session restores the exact same visual state via `syncTo(progress, {animate:false})`.

Never call `Math.random()` inside a strategy.

## Vibe → mechanism mapping

| Vibe    | Mechanism        | Rationale                                    |
|---------|------------------|----------------------------------------------|
| Serene  | Liquid diffusion | ink bleeding matches watercolor/sumi-e media  |
| Bold    | Paint removal    | scratchy and physical, matches graphic energy |
| Surreal | Fragment assembly| dream-logic pieces snapping into place        |
| Minimal | Pixel resolution | clean, technical, precise                     |
| Cosmic  | Noise → signal   | static resolving into stars                   |
| Lush    | Organic mask     | blob openings read like foliage unfurling     |

Mapping lives in the manifest per-vibe, not hardcoded in the renderer, so it
can be re-pointed without touching strategy code.

---

## 1. Liquid diffusion — Serene

Color bleeds outward from random origin points on an empty canvas.

- Seed 14–20 origin points at random positions (weighted to avoid clustering:
  reject a point within ~8% of canvas width of an existing one, max 20 tries).
- Each origin has its own growth rate multiplier (0.6–1.4) and a start offset,
  so they don't bloom in unison.
- Edge irregularity: each origin is drawn as ~7 overlapping circles with small
  jittered offsets from the center, radii varying ±25%. Cheap, reads as organic.
- Draw the union of blobs into an offscreen **mask canvas** (white on
  transparent), then composite:
  ```js
  ctx.drawImage(img, 0, 0, w, h);
  ctx.globalCompositeOperation = 'destination-in';
  ctx.drawImage(maskCanvas, 0, 0);
  ```
  With `accumulative: true`, only draw the newly grown ring each step — grow the
  mask, then re-composite only the dirty bounding boxes.
- Soften mask edges with a small `filter: blur(Npx)` on the mask context
  (progress-scaled, ~1.5% of canvas width) for the wet-bleed look.

## 2. Paint removal — Bold

Inverse of painting: an opaque textured layer covering the artwork is worn away.

- Cover layer: pre-rendered once into an offscreen canvas — flat neutral fill
  plus procedural texture (seeded scratches, fiber streaks, blotches). Do this
  once at `init`, never per step.
- Each step, erase strokes from the cover with
  `globalCompositeOperation = 'destination-out'` using irregular brush shapes
  (a short quadratic path stroked with a wide, soft, jittered width).
- Stroke placement is seeded-random in position and angle. **Do not** sweep in
  a readable direction, and do not let strokes trace subject edges.
- Composite: artwork drawn first, cover layer over it. Only the cover changes.

## 3. Fragment assembly — Surreal

The finished piece is shattered into irregular fragments that snap into place.

- Build a jittered grid: 20×20 to 26×26 cells, each cell's corner points offset
  by up to ±40% of cell size (a jittered lattice, not Voronoi — far cheaper and
  visually equivalent here).
- Assign every fragment a reveal threshold via a **seeded shuffle** of indices.
  Uncorrelated with position — this is what prevents spoilers.
- Draw a fragment: `save() → clip(path) → drawImage(img) → restore()`.
- Snap-in: fragments crossing their threshold in the current step animate from
  an offset (±6% canvas, rotation ±10°, opacity 0→1) to final. Only that step's
  fragments (~10 of 576) animate; everything already revealed is static pixels
  on the accumulating canvas and costs nothing.
- Because it accumulates, the animating fragments need a small scratch canvas so
  their motion doesn't smear the accumulated layer. Composite scratch over base
  each frame during the 700ms transition, then bake in and discard.

## 4. Pixel resolution — Minimal

The artwork exists from second one, at 1×1 resolution.

Cheapest of the six. Levels: 1 → 2 → 4 → 8 → 16 → 32 → 64 → 128 → 256 → full.

- Map progress to a level index; `drawImage` the source down to `size×size` on a
  tiny offscreen, then draw that back up to full canvas with
  `imageSmoothingEnabled = false`.
- Crossfade between adjacent levels during the transition (draw level N, then
  level N+1 at rising alpha) so it doesn't visibly pop.
- Full-redraw, but the work is proportional to the tiny buffer, not the canvas.
- Note: this one technically contains the whole image from the start. That's
  fine and intended — at 4×4 there is no recoverable information. Do not go
  above 16×16 before ~50% progress.

## 5. Noise → signal — Cosmic

Canvas starts as full visual static; pixels resolve into the artwork.

Most expensive mechanism. Constrain it:

- Work on a **reduced-resolution buffer**, max 480px on the long edge, then
  scale up to the canvas. Never per-pixel loop at full resolution.
- Maintain a `Uint8Array` cell state: 0 = noise, 1 = resolved.
- Each step: resolve a seeded-random subset toward the target count, and
  **revert a small fraction (~3%) back to noise.** The occasional backslide is
  what makes it read as *decoding* rather than fading.
- Resolved cells sample the artwork; unresolved cells get seeded noise
  (grayscale, or tinted toward the artwork's dominant hue from the manifest —
  tinting looks better and costs nothing since it's a single multiply).
- Write via one `putImageData` on the small buffer per frame, then one
  `drawImage` scale-up. Two operations per frame, not thousands.
- Regenerate noise values only every ~3rd frame; static that shimmers at 60fps
  is unpleasant and wasteful.

## 6. Organic mask reveal — Lush

Many small irregular windows open across the canvas.

- Same masking technique as diffusion, different distribution: 120–200 small
  blobs at seeded positions, each scaling up from 0.
- Blobs have staggered start thresholds spread across the whole progress range,
  so new windows keep appearing rather than all growing together.
- Blob shape: 5–8 point closed path with jittered radii, drawn with
  `quadraticCurveTo` for soft lobes.
- Late in progress, blobs overlap and merge into full coverage. Guarantee
  100% coverage at progress 1.0 by drawing a final full-canvas mask fill during
  the last step — do not rely on blobs happening to cover everything.

---

## Timing curve

Do **not** map reveal progress linearly to elapsed time. Linear reads as a
progress bar with a picture on it. Non-linear reads as something growing.

Piecewise-linear map from time fraction `t` to reveal fraction `r`, kept in
`curve.js` as a tunable table:

```js
const STAGES = [
  [0.00, 0.00],
  [0.20, 0.08],   // barely anything — a suggestion of activity
  [0.60, 0.45],   // shapes forming, subject still ambiguous
  [0.95, 0.88],   // detail arrives
  [1.00, 1.00],   // final flourish in the last 75 seconds
];
```

Interpolate linearly between control points, then apply a mild `smoothstep`
within each segment so stage boundaries aren't visible as kinks.

Why this shape: the first fifth feels like nothing is happening (which is the
point — you're meant to be working, not watching), the middle carries most of
the visible change, and the last 5% delivers a distinct payoff moment at
completion.

Keep the table in one place. Tuning this curve is the highest-leverage feel
adjustment in the app, and it will get tuned repeatedly.

## Verification harness

Build `dev/reveal-lab.html` (dev-only, excluded from the production bundle):

- Grid of all six mechanisms rendering the same artwork side by side.
- A progress slider, 0–1, driving all of them.
- A "screenshot at 30%" button that renders all six at `progress = 0.3`.
- FPS/frame-time readout during transitions.

This is how the no-spoiler rule and the perf budget actually get checked.
Build it in Phase 3, before wiring the reveal to the real timer.
