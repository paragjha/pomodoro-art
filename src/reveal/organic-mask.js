import { createOffscreen } from "./_shared.js";

const MIN_BLOBS = 120;
const MAX_BLOBS = 200;
const GROWTH_SPAN = 0.15; // progress a blob takes to reach full size once open

function makeBlobPoints(rng) {
  const count = rng.int(5, 8);
  return Array.from({ length: count }, (_, i) => ({
    angle: (i / count) * Math.PI * 2,
    jitter: rng.range(0.7, 1.3),
  }));
}

function drawBlobPath(ctx, cx, cy, radius, points) {
  const at = (p) => [cx + Math.cos(p.angle) * radius * p.jitter, cy + Math.sin(p.angle) * radius * p.jitter];
  ctx.beginPath();
  const [fx, fy] = at(points[0]);
  ctx.moveTo(fx, fy);
  for (let i = 1; i <= points.length; i++) {
    const prev = points[i - 1];
    const curr = points[i % points.length];
    const [px, py] = at(prev);
    const [x, y] = at(curr);
    ctx.quadraticCurveTo(px, py, (px + x) / 2, (py + y) / 2);
  }
  ctx.closePath();
  ctx.fill();
}

function buildBlobs(rng, w, h) {
  const count = rng.int(MIN_BLOBS, MAX_BLOBS);
  const maxRadius = Math.max(w, h) * 0.045;
  const thresholds = rng.shuffle(Array.from({ length: count }, (_, i) => i / count));

  return Array.from({ length: count }, (_, i) => ({
    x: rng.range(0, w),
    y: rng.range(0, h),
    radius: maxRadius * rng.range(0.6, 1.2),
    threshold: thresholds[i],
    points: makeBlobPoints(rng),
  }));
}

// Lush — many small windows open across the canvas and merge into full
// coverage. The mask is never cleared: blobs only grow, and a final
// full-canvas fill at progress 1 guarantees no gaps survive the merge.
export default {
  id: "organic-mask",
  accumulative: true,
  init({ ctx, img, w, h, rng }) {
    return {
      ctx,
      img,
      w,
      h,
      blobs: buildBlobs(rng, w, h),
      mask: createOffscreen(w, h),
      drawnProgress: -1,
    };
  },
  draw(state, progress) {
    if (progress <= state.drawnProgress) return;
    state.drawnProgress = progress;

    const { ctx, img, w, h, mask, blobs } = state;
    mask.ctx.fillStyle = "#fff";

    if (progress >= 1) {
      mask.ctx.fillRect(0, 0, w, h);
    } else {
      for (const b of blobs) {
        if (b.threshold > progress) continue;
        const age = Math.min(1, (progress - b.threshold) / GROWTH_SPAN);
        if (age <= 0) continue;
        drawBlobPath(mask.ctx, b.x, b.y, b.radius * age, b.points);
      }
    }

    ctx.clearRect(0, 0, w, h);
    ctx.drawImage(img, 0, 0, w, h);
    ctx.save();
    ctx.globalCompositeOperation = "destination-in";
    ctx.drawImage(mask.canvas, 0, 0);
    ctx.restore();
  },
};
