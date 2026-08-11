import { createOffscreen } from "./_shared.js";

const STROKE_COUNT = 140;
const FIBER_COUNT = 260;
const BLOTCH_COUNT = 40;

function paintCoverTexture(ctx, w, h, rng) {
  ctx.fillStyle = "#3a3a38";
  ctx.fillRect(0, 0, w, h);

  ctx.strokeStyle = "rgba(0,0,0,0.15)";
  for (let i = 0; i < FIBER_COUNT; i++) {
    ctx.lineWidth = rng.range(0.5, 1.5);
    const x = rng.range(0, w);
    const y = rng.range(0, h);
    const len = rng.range(10, 40);
    const angle = rng.range(0, Math.PI * 2);
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + Math.cos(angle) * len, y + Math.sin(angle) * len);
    ctx.stroke();
  }

  ctx.fillStyle = "rgba(255,255,255,0.05)";
  for (let i = 0; i < BLOTCH_COUNT; i++) {
    const r = rng.range(8, 30);
    ctx.beginPath();
    ctx.arc(rng.range(0, w), rng.range(0, h), r, 0, Math.PI * 2);
    ctx.fill();
  }
}

function buildStrokes(rng, w, h, count) {
  const thresholds = rng.shuffle(Array.from({ length: count }, (_, i) => i / count));
  return thresholds.map((threshold) => ({
    threshold,
    applied: false,
    x: rng.range(0, w),
    y: rng.range(0, h),
    cx: rng.range(0, w),
    cy: rng.range(0, h),
    x2: rng.range(0, w),
    y2: rng.range(0, h),
    width: rng.range(w * 0.02, w * 0.05),
  }));
}

// Bold — an opaque textured cover is worn away in irregular strokes,
// revealing the artwork beneath. destination-out on the cover canvas is
// naturally accumulative: an erased stroke never needs to be redrawn.
export default {
  id: "paint-removal",
  accumulative: true,
  init({ ctx, img, w, h, rng }) {
    const cover = createOffscreen(w, h);
    paintCoverTexture(cover.ctx, w, h, rng);
    const strokes = buildStrokes(rng, w, h, STROKE_COUNT);

    ctx.drawImage(img, 0, 0, w, h);
    ctx.drawImage(cover.canvas, 0, 0);

    return { ctx, img, w, h, cover, strokes, drawnProgress: -1 };
  },
  draw(state, progress) {
    if (progress <= state.drawnProgress) return;
    state.drawnProgress = progress;

    const { ctx, img, w, h, cover, strokes } = state;
    let changed = false;

    for (const s of strokes) {
      if (s.applied || s.threshold > progress) continue;
      s.applied = true;
      changed = true;
      cover.ctx.save();
      cover.ctx.globalCompositeOperation = "destination-out";
      cover.ctx.lineCap = "round";
      cover.ctx.lineWidth = s.width;
      cover.ctx.beginPath();
      cover.ctx.moveTo(s.x, s.y);
      cover.ctx.quadraticCurveTo(s.cx, s.cy, s.x2, s.y2);
      cover.ctx.stroke();
      cover.ctx.restore();
    }

    if (progress >= 1) {
      cover.ctx.clearRect(0, 0, w, h);
      changed = true;
    }

    if (!changed) return;
    ctx.clearRect(0, 0, w, h);
    ctx.drawImage(img, 0, 0, w, h);
    ctx.drawImage(cover.canvas, 0, 0);
  },
};
