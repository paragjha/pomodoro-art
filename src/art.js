// 1x1 AVIF test image — feature-detect once, cache the result.
const TINY_AVIF =
  "data:image/avif;base64,AAAAIGZ0eXBhdmlmAAAAAGF2aWZtaWYxbWlhZk1BMUIAAADybWV0YQAAAAAAAAAoaGRscgAAAAAAAAAAcGljdAAAAAAAAAAAAAAAAGxpYmF2aWYAAAAADnBpdG0AAAAAAAEAAAAeaWxvYwAAAABEAAABAAEAAAABAAABGgAAAB0AAAAoaWluZgAAAAAAAQAAABppbmZlAgAAAAABAABhdjAxQ29sb3IAAAAAamlwcnAAAABLaXBjbwAAABRpc3BlAAAAAAAAAAEAAAABAAAAEHBpeGkAAAAAAwgICAAAAAxhdjFDgQAMAAAAABNjb2xybmNseAACAAIABoAAAAAXaXBtYQAAAAAAAAABAAEEAQKDBAAAAB9tZGF0EgAKCBgABogQEDQgMgkQAAAAB8dSLfI=";

let manifestPromise = null;
export function loadManifest() {
  if (!manifestPromise) {
    manifestPromise = fetch("/art-manifest.json").then((r) => r.json());
  }
  return manifestPromise;
}

let avifSupportPromise = null;
export function detectAvifSupport() {
  if (!avifSupportPromise) {
    avifSupportPromise = new Promise((resolve) => {
      const img = new Image();
      img.onload = () => resolve(img.width === 1);
      img.onerror = () => resolve(false);
      img.src = TINY_AVIF;
    });
  }
  return avifSupportPromise;
}

// Prefer uncollected pieces; if the whole pool is collected, repeat starting
// with the least-recently-collected. Never repeat the immediately-previous
// piece in a vibe with 2+ pieces. Small pools are never hidden or disabled.
export function selectArtwork({ vibe, manifest, collection, lastSeenId }) {
  const pool = manifest.artworks.filter((a) => a.vibe === vibe);
  if (pool.length === 0) {
    throw new Error(`art: no artworks for vibe "${vibe}"`);
  }

  const uncollected = pool.filter((a) => !collection[a.id]);
  let candidates = uncollected.length > 0 ? uncollected : pool;

  if (pool.length >= 2 && lastSeenId) {
    const withoutLast = candidates.filter((a) => a.id !== lastSeenId);
    if (withoutLast.length > 0) candidates = withoutLast;
  }

  if (uncollected.length === 0) {
    candidates = [...candidates].sort((a, b) => {
      const ta = collection[a.id]?.collectedAt ?? 0;
      const tb = collection[b.id]?.collectedAt ?? 0;
      return ta - tb;
    });
    return candidates[0];
  }

  return candidates[Math.floor(Math.random() * candidates.length)];
}

export async function loadArtworkImage(artwork, format) {
  const img = new Image();
  img.src = artwork.src[format];
  await img.decode();
  return img;
}

export function vibeCounts(manifest, collection) {
  const counts = {};
  for (const [id, meta] of Object.entries(manifest.vibes)) {
    const pool = manifest.artworks.filter((a) => a.vibe === id);
    const collected = pool.filter((a) => collection[a.id]).length;
    counts[id] = { label: meta.label, reveal: meta.reveal, total: pool.length, collected };
  }
  return counts;
}
