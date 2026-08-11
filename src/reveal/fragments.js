import { createOffscreen } from "./_shared.js";

const GRID_MIN = 20;
const GRID_MAX = 26;
const JITTER_FRAC = 0.4;
const ANIM_SPAN = 1 / 60; // one step's worth of progress

function buildLattice(rng, w, h, cols, rows) {
  const cellW = w / cols;
  const cellH = h / rows;
  const points = [];
  for (let ry = 0; ry <= rows; ry++) {
    const row = [];
    for (let rx = 0; rx <= cols; rx++) {
      const edgeX = rx === 0 || rx === cols;
      const edgeY = ry === 0 || ry === rows;
      const jx = edgeX ? 0 : rng.range(-JITTER_FRAC, JITTER_FRAC) * cellW;
      const jy = edgeY ? 0 : rng.range(-JITTER_FRAC, JITTER_FRAC) * cellH;
      row.push({ x: rx * cellW + jx, y: ry * cellH + jy });
    }
    points.push(row);
  }
  return points;
}

function buildFragments(rng, w, h) {
  const cols = rng.int(GRID_MIN, GRID_MAX);
  const rows = rng.int(GRID_MIN, GRID_MAX);
  const points = buildLattice(rng, w, h, cols, rows);

  const cells = [];
  for (let ry = 0; ry < rows; ry++) {
    for (let rx = 0; rx < cols; rx++) {
      const p00 = points[ry][rx];
      const p10 = points[ry][rx + 1];
      const p11 = points[ry + 1][rx + 1];
      const p01 = points[ry + 1][rx];
      cells.push({
        path: [p00, p10, p11, p01],
        cx: (p00.x + p10.x + p11.x + p01.x) / 4,
        cy: (p00.y + p10.y + p11.y + p01.y) / 4,
        offsetAngle: rng.range(0, Math.PI * 2),
        rotation: rng.range(-10, 10) * (Math.PI / 180),
        settled: false,
      });
    }
  }

  // Uncorrelated with position — this is what prevents spoilers.
  const thresholds = rng.shuffle(cells.map((_, i) => i / cells.length));
  cells.forEach((c, i) => {
    c.threshold = thresholds[i];
  });

  return cells;
}

function clipFragment(ctx, cell) {
  ctx.beginPath();
  const [p0, ...rest] = cell.path;
  ctx.moveTo(p0.x, p0.y);
  for (const p of rest) ctx.lineTo(p.x, p.y);
  ctx.closePath();
  ctx.clip();
}

function drawSettledFragment(ctx, img, w, h, cell) {
  ctx.save();
  clipFragment(ctx, cell);
  ctx.drawImage(img, 0, 0, w, h);
  ctx.restore();
}

function drawAnimatingFragment(ctx, img, w, h, cell, age) {
  const dist = Math.max(w, h) * 0.06 * (1 - age);
  ctx.save();
  ctx.globalAlpha = age;
  ctx.translate(cell.cx, cell.cy);
  ctx.rotate(cell.rotation * (1 - age));
  ctx.translate(
    -cell.cx + Math.cos(cell.offsetAngle) * dist,
    -cell.cy + Math.sin(cell.offsetAngle) * dist,
  );
  clipFragment(ctx, cell);
  ctx.drawImage(img, 0, 0, w, h);
  ctx.restore();
}

// Surreal — the piece shatters into a jittered grid of fragments that snap
// into place in seed-shuffled (spoiler-safe) order. Settled fragments are
// baked into a persistent `base` layer so the visible canvas can be cleared
// and redrawn every frame without losing already-revealed pixels.
export default {
  id: "fragments",
  accumulative: true,
  init({ ctx, img, w, h, rng }) {
    return {
      ctx,
      img,
      w,
      h,
      cells: buildFragments(rng, w, h),
      base: createOffscreen(w, h),
    };
  },
  draw(state, progress) {
    const { ctx, img, w, h, cells, base } = state;

    for (const cell of cells) {
      if (cell.settled) continue;
      const fullyGrown = progress >= 1 || (cell.threshold <= progress && progress - cell.threshold >= ANIM_SPAN);
      if (fullyGrown) {
        drawSettledFragment(base.ctx, img, w, h, cell);
        cell.settled = true;
      }
    }

    ctx.clearRect(0, 0, w, h);
    ctx.drawImage(base.canvas, 0, 0);
    if (progress >= 1) return;

    for (const cell of cells) {
      if (cell.settled || cell.threshold > progress) continue;
      const age = Math.min(1, (progress - cell.threshold) / ANIM_SPAN);
      drawAnimatingFragment(ctx, img, w, h, cell, age);
    }
  },
};
