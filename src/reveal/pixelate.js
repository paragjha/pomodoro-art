import { createOffscreen } from "./_shared.js";

// 0 is a sentinel for "full resolution". Levels stay <=16 below ~50%
// progress, since there's nothing recoverable at 4x4 anyway.
const LEVELS = [1, 2, 4, 8, 16, 32, 64, 128, 256, 0];
const TINY_BUFFER = 256;

function renderLevel(ctx, img, w, h, size, tiny) {
  if (size === 0) {
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(img, 0, 0, w, h);
    return;
  }
  tiny.ctx.clearRect(0, 0, TINY_BUFFER, TINY_BUFFER);
  tiny.ctx.imageSmoothingEnabled = true;
  tiny.ctx.drawImage(img, 0, 0, size, size);
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(tiny.canvas, 0, 0, size, size, 0, 0, w, h);
}

// Minimal — full-redraw, but the expensive part (resizing) always happens on
// a tiny buffer, so cost is independent of canvas size.
export default {
  id: "pixelate",
  accumulative: false,
  init({ ctx, img, w, h }) {
    return {
      ctx,
      img,
      w,
      h,
      tiny: createOffscreen(TINY_BUFFER, TINY_BUFFER),
      layerA: createOffscreen(w, h),
      layerB: createOffscreen(w, h),
    };
  },
  draw(state, progress) {
    const { ctx, img, w, h, tiny, layerA, layerB } = state;
    const span = LEVELS.length - 1;
    const scaled = Math.min(span, Math.max(0, progress) * span);
    const idx = Math.floor(scaled);
    const frac = scaled - idx;
    const sizeA = LEVELS[idx];
    const sizeB = LEVELS[Math.min(span, idx + 1)];

    renderLevel(layerA.ctx, img, w, h, sizeA, tiny);
    ctx.clearRect(0, 0, w, h);
    ctx.globalAlpha = 1;
    ctx.drawImage(layerA.canvas, 0, 0);

    if (frac > 0 && sizeB !== sizeA) {
      renderLevel(layerB.ctx, img, w, h, sizeB, tiny);
      ctx.globalAlpha = frac;
      ctx.drawImage(layerB.canvas, 0, 0);
      ctx.globalAlpha = 1;
    }
  },
};
