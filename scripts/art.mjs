import { readdirSync, mkdirSync, writeFileSync, existsSync } from "node:fs";
import { join, basename } from "node:path";
import sharp from "sharp";

const SRC_DIR = "art-src";
const OUT_DIR = join("public", "art");
const MANIFEST_PATH = join("public", "art-manifest.json");

const LONG_EDGE = 1600;
const AVIF_QUALITY = 42;
const AVIF_MIN_QUALITY = 24;
const WEBP_QUALITY = 65;
const WEBP_MIN_QUALITY = 32;
const AVIF_MAX_BYTES = 180 * 1024;
const WEBP_MAX_BYTES = 250 * 1024;

const VIBES = {
  serene: { label: "Serene", reveal: "diffusion" },
  bold: { label: "Bold", reveal: "paint-removal" },
  surreal: { label: "Surreal", reveal: "fragments" },
  minimal: { label: "Minimal", reveal: "pixelate" },
  cosmic: { label: "Cosmic", reveal: "noise" },
  lush: { label: "Lush", reveal: "organic-mask" },
};

// Seeded from docs/art-inventory.md. id -> { title, medium, orientation }
const CATALOG = {
  "serene-watercolor-mountain-lake": { title: "Misty Mountain Lake at Dawn", medium: "watercolor", orientation: "square" },
  "serene-sumie-pine-cliff": { title: "Misty Sumi-e Mountains with Lone Pine", medium: "sumi-e ink wash", orientation: "landscape" },
  "serene-wisteria-garden-path": { title: "Sunlit Wisteria Garden Path", medium: "impressionist oil", orientation: "portrait" },
  "serene-pastel-beach-lighthouse": { title: "Twilight Beach with Lighthouse", medium: "pastel chalk", orientation: "landscape" },
  "serene-digital-forest-stream": { title: "Quiet Forest Stream", medium: "soft digital", orientation: "square" },
  "serene-gouache-hills": { title: "Rolling Hills at Sunrise", medium: "gouache", orientation: "landscape" },
  "serene-pencil-stone-bridge": { title: "Misty Stone Bridge and Willow Stream", medium: "graphite pencil", orientation: "portrait" },
  "serene-colorpencil-autumn-oak": { title: "Golden Oak in an Autumn Meadow", medium: "colored pencil", orientation: "square" },
  "serene-ethereal-dawn-lake": { title: "Misty Dawn on a Quiet Lake", medium: "ethereal digital", orientation: "landscape" },

  "bold-fauvist-harbor-village": { title: "Fauvist Harbor Village at Sunset", medium: "fauvist oil", orientation: "landscape" },
  "bold-expressionist-lightning-city": { title: "Lightning Over the Stormy Cityscape", medium: "expressionist impasto", orientation: "square" },
  "bold-woodblock-wave-red-sun": { title: "Indigo Wave Beneath the Red Sun", medium: "Japanese woodblock", orientation: "portrait" },

  "surreal-floating-islands-waterfall": { title: "Floating Islands in the Waterfall Sky", medium: "digital painting", orientation: "landscape" },
  "surreal-kurosawa-twin-moons": { title: "Lone Wanderer Beneath Twin Moons", medium: "cinematic (Kurosawa)", orientation: "landscape" },
  "surreal-wesanderson-diorama": { title: "Floating Bellhop Room in the Clouds", medium: "diorama (Anderson)", orientation: "square" },
  "surreal-crewdson-pool": { title: "Stormlit Backyard Pool Retreat", medium: "fine art photography", orientation: "landscape" },
  "surreal-floating-library": { title: "Celestial Spiral Library", medium: "watercolor and ink", orientation: "portrait" },
  "surreal-clay-vanitas": { title: "Clay Vanitas with Time and Transformation", medium: "claymation still life", orientation: "square" },

  "minimal-ink-maple-leaf": { title: "Single Maple Leaf", medium: "ink line drawing", orientation: "square" },
  "minimal-sugimoto-horizon": { title: "Monochrome Horizon Serenity", medium: "fine art photography", orientation: "landscape" },
  "minimal-gouache-sailboat": { title: "Solitary Sailboat on Calm Seas", medium: "gouache", orientation: "landscape" },

  "cosmic-vangogh-starry-night": { title: "Cosmic Starry Night Landscape", medium: "post-impressionist (Van Gogh)", orientation: "square" },
  "cosmic-ukiyoe-moon-torii": { title: "Moonlit Ukiyo-e Sea and Torii", medium: "ukiyo-e woodblock", orientation: "landscape" },

  "lush-vangogh-garden-path": { title: "Overgrown Garden Path", medium: "post-impressionist (Van Gogh)", orientation: "portrait" },
  "lush-ukiyoe-bamboo-koi": { title: "Golden Koi in a Bamboo Grove", medium: "rimpa / ukiyo-e", orientation: "portrait" },
};

function idFromFilename(filename) {
  const stem = basename(filename, ".png");
  return stem
    .replace(/^\d+_/, "")
    .replace(/_v\d+$/i, "")
    .replace(/_/g, "-");
}

function vibeFromId(id) {
  return id.split("-")[0];
}

function toHex(channel) {
  return Math.round(channel).toString(16).padStart(2, "0");
}

async function dominantColor(image) {
  const { dominant } = await image.stats();
  return `#${toHex(dominant.r)}${toHex(dominant.g)}${toHex(dominant.b)}`;
}

// Re-encode at falling quality until the output fits its budget. Reports the
// offender (still logged by the caller) if it can't fit even at the floor.
async function encodeToBudget(base, { format, startQuality, minQuality, step, maxBytes, outPath }) {
  let quality = startQuality;
  let info;
  for (;;) {
    const pipeline = base.clone().withMetadata(false);
    pipeline[format]({ quality });
    info = await pipeline.toFile(outPath);
    if (info.size <= maxBytes || quality <= minQuality) break;
    quality = Math.max(minQuality, quality - step);
  }
  return info;
}

async function processMaster(filename) {
  const id = idFromFilename(filename);
  const entry = CATALOG[id];
  if (!entry) {
    throw new Error(`art.mjs: no catalog entry for id "${id}" (from ${filename}) — add it to CATALOG`);
  }

  const srcPath = join(SRC_DIR, filename);
  const base = sharp(srcPath).resize({
    width: LONG_EDGE,
    height: LONG_EDGE,
    fit: "inside",
    withoutEnlargement: true,
  });

  const dominant = await dominantColor(sharp(srcPath));

  const avifPath = join(OUT_DIR, `${id}.avif`);
  const avifInfo = await encodeToBudget(base, {
    format: "avif",
    startQuality: AVIF_QUALITY,
    minQuality: AVIF_MIN_QUALITY,
    step: 5,
    maxBytes: AVIF_MAX_BYTES,
    outPath: avifPath,
  });

  const webpPath = join(OUT_DIR, `${id}.webp`);
  const webpInfo = await encodeToBudget(base, {
    format: "webp",
    startQuality: WEBP_QUALITY,
    minQuality: WEBP_MIN_QUALITY,
    step: 6,
    maxBytes: WEBP_MAX_BYTES,
    outPath: webpPath,
  });

  const offenders = [];
  if (avifInfo.size > AVIF_MAX_BYTES) {
    offenders.push(`${id}.avif is ${(avifInfo.size / 1024).toFixed(1)} KB, exceeds ${AVIF_MAX_BYTES / 1024} KB`);
  }
  if (webpInfo.size > WEBP_MAX_BYTES) {
    offenders.push(`${id}.webp is ${(webpInfo.size / 1024).toFixed(1)} KB, exceeds ${WEBP_MAX_BYTES / 1024} KB`);
  }

  return {
    id,
    title: entry.title,
    vibe: vibeFromId(id),
    medium: entry.medium,
    orientation: entry.orientation,
    w: avifInfo.width,
    h: avifInfo.height,
    dominant,
    src: { avif: `/art/${id}.avif`, webp: `/art/${id}.webp` },
    offenders,
  };
}

async function main() {
  if (!existsSync(SRC_DIR)) {
    console.error(`art.mjs: ${SRC_DIR}/ not found — see docs/04-art-pipeline.md Step 0`);
    process.exit(1);
  }
  mkdirSync(OUT_DIR, { recursive: true });

  const files = readdirSync(SRC_DIR).filter((f) => f.toLowerCase().endsWith(".png"));
  if (files.length === 0) {
    console.error(`art.mjs: no PNG masters found in ${SRC_DIR}/`);
    process.exit(1);
  }

  const artworks = [];
  const allOffenders = [];

  for (const file of files) {
    const result = await processMaster(file);
    const { offenders, ...artwork } = result;
    artworks.push(artwork);
    if (offenders.length) allOffenders.push(...offenders);
    console.log(`art.mjs: ${artwork.id} -> ${artwork.w}x${artwork.h}, dominant ${artwork.dominant}`);
  }

  artworks.sort((a, b) => a.id.localeCompare(b.id));

  const manifest = { version: 1, vibes: VIBES, artworks };
  writeFileSync(MANIFEST_PATH, JSON.stringify(manifest, null, 2));

  console.log(`art.mjs: wrote ${artworks.length} artworks to ${MANIFEST_PATH}`);

  if (allOffenders.length) {
    console.error("art.mjs: size budget exceeded:");
    for (const line of allOffenders) console.error(`  - ${line}`);
    console.error("art.mjs: lower quality for the offending format(s) and re-run.");
    process.exit(1);
  }
}

main();
