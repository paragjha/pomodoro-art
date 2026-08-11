import { createOffscreen } from "./_shared.js";

const MIN_ORIGINS = 14;
const MAX_ORIGINS = 20;
const REJECT_DIST_FRAC = 0.08;
const MAX_TRIES = 20;
const CIRCLES_PER_ORIGIN = 7;

function placeOrigins(rng, w, h, count) {
  const origins = [];
  const minDist = w * REJECT_DIST_FRAC;

  for (let i = 0; i < count; i++) {
    let x, y, tries, tooClose;
    do {
      x = rng.range(0, w);
      y = rng.range(0, h);
      tooClose = origins.some((o) => Math.hypot(o.x - x, o.y - y) < minDist);
      tries = (tries || 0) + 1;
    } while (tooClose && tries < MAX_TRIES);

    origins.push({
      x,
      y,
      rate: rng.range(0.6, 1.4),
      startOffset: rng.range(0, 0.15),
      circles: Array.from({ length: CIRCLES_PER_ORIGIN }, () => ({
        dx: rng.range(-0.3, 0.3),
        dy: rng.range(-0.3, 0.3),
        radiusMul: rng.range(0.75, 1.25),
      })),
    });
  }

  return origins;
}

// Serene — color bleeds outward from seeded origin points, like ink on wet
// paper. The mask only ever grows (bigger circles painted over smaller ones
// at the same center), so it never needs clearing between steps.
export default {
  id: "diffusion",
  accumulative: true,
  init({ ctx, img, w, h, rng }) {
    const count = rng.int(MIN_ORIGINS, MAX_ORIGINS);
    return {
      ctx,
      img,
      w,
      h,
      origins: placeOrigins(rng, w, h, count),
      mask: createOffscreen(w, h),
      maxRadius: Math.max(w, h) * 0.22,
      drawnProgress: -1,
    };
  },
  draw(state, progress) {
    if (progress <= state.drawnProgress) return;
    state.drawnProgress = progress;

    const { ctx, img, w, h, mask, origins, maxRadius } = state;
    const blurPx = progress * w * 0.015;
    mask.ctx.filter = blurPx > 0.5 ? `blur(${blurPx}px)` : "none";
    mask.ctx.fillStyle = "#fff";

    if (progress >= 1) {
      mask.ctx.filter = "none";
      mask.ctx.fillRect(0, 0, w, h);
    } else {
      for (const o of origins) {
        const local = Math.max(0, progress - o.startOffset) * o.rate;
        if (local <= 0) continue;
        const radius = maxRadius * Math.min(1, local);
        for (const c of o.circles) {
          const r = radius * c.radiusMul;
          if (r <= 0) continue;
          mask.ctx.beginPath();
          mask.ctx.arc(o.x + c.dx * radius, o.y + c.dy * radius, r, 0, Math.PI * 2);
          mask.ctx.fill();
        }
      }
    }
    mask.ctx.filter = "none";

    ctx.clearRect(0, 0, w, h);
    ctx.drawImage(img, 0, 0, w, h);
    ctx.save();
    ctx.globalCompositeOperation = "destination-in";
    ctx.drawImage(mask.canvas, 0, 0);
    ctx.restore();
  },
};
