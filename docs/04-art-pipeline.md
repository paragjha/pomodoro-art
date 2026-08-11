# 04 — Art pipeline

## The problem

The 25 PNG masters total **~68 MB**. Largest single file is 4.1 MB. Shipping
these as-is would make the site unusable and blow the budget by ~270×.

This pipeline is a hard gate: **no PNG from `art-src/` is ever served.**

## Step 0 — move the masters (do this first, once)

The 25 PNGs currently sit in the project root. Move them:

```
mkdir art-src
mv [0-9][0-9]_*.png art-src/
```

Add to `.gitignore`:
```
art-src/
public/art/
dist/
node_modules/
```

Masters are inputs, not deliverables. Keep them locally / in cloud storage, not
in the repo.

## Step 1 — `npm run art`

`scripts/art.mjs` — a build-time Node script using `sharp` (devDependency only,
never shipped).

For each master:

| Output           | Format | Long edge | Quality | Target size |
|------------------|--------|-----------|---------|-------------|
| `{id}.avif`      | AVIF   | 1600px    | ~50     | ≤ 180 KB    |
| `{id}.webp`      | WebP   | 1600px    | ~78     | ≤ 250 KB    |

- 1600px on the long edge is plenty: the canvas renders at CSS size × DPR, and
  the reveal mechanisms destroy fine detail for most of the session anyway.
- **Fail the build** if any output exceeds its target. Don't silently ship a
  1 MB file. Log the offender and let the operator lower quality.
- Strip all metadata (`.withMetadata(false)`).
- Do not upscale. Do not pad. Preserve aspect ratio exactly.

Also extract, per piece:

- `dominant` — dominant hex color (`sharp().stats()`). Used by the noise
  mechanism for tinting and as the canvas background before load.
- `w`, `h` — output dimensions, so the canvas can size itself before the image
  arrives and avoid a layout shift.

## Step 2 — manifest generation

The script writes `public/art-manifest.json`. Schema:

```json
{
  "version": 1,
  "vibes": {
    "serene":  { "label": "Serene",  "reveal": "diffusion" },
    "bold":    { "label": "Bold",    "reveal": "paint-removal" },
    "surreal": { "label": "Surreal", "reveal": "fragments" },
    "minimal": { "label": "Minimal", "reveal": "pixelate" },
    "cosmic":  { "label": "Cosmic",  "reveal": "noise" },
    "lush":    { "label": "Lush",    "reveal": "organic-mask" }
  },
  "artworks": [
    {
      "id": "serene-watercolor-mountain-lake",
      "title": "Misty Mountain Lake at Dawn",
      "vibe": "serene",
      "medium": "watercolor",
      "orientation": "square",
      "w": 1600, "h": 1600,
      "dominant": "#b9c4d8",
      "src": { "avif": "/art/serene-watercolor-mountain-lake.avif",
               "webp": "/art/serene-watercolor-mountain-lake.webp" }
    }
  ]
}
```

- `id` is derived from the master filename minus the leading index and `_v2`
  suffix, kebab-cased. Stable ids matter — they're the `localStorage` keys for
  the collection. **Never renumber or rename after launch.**
- `title` is human-written, not derived. Seed the titles from
  `docs/art-inventory.md` and keep them in a small lookup in the script.
- Reveal mechanism is per-vibe, not per-artwork.

## Step 3 — serving

- Long-cache the art directory: `Cache-Control: public, max-age=31536000, immutable`.
  Filenames are content-stable, so this is safe.
- Do **not** preload any artwork in `index.html`.
- Fetch exactly one image per session, after selection.
- AVIF support: detect once at boot with a 1-pixel test image, cache the result,
  pick the URL. Fall back to WebP. No `<picture>` needed — we draw to canvas.

## Inventory

25 pieces. Full list with dimensions and vibe assignments in
`docs/art-inventory.md`.

Distribution: Serene 9, Surreal 6, Bold 3, Minimal 3, Cosmic 2, Lush 2.

Uneven by design — see `docs/01-product-spec.md` for how selection handles small
pools.
