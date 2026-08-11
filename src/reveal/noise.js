import { createOffscreen } from "./_shared.js";

const MAX_BUFFER = 480;
const BACKSLIDE_FRAC = 0.03;
const NOISE_REGEN_EVERY = 3;

function bufferSize(w, h) {
  const scale = Math.min(1, MAX_BUFFER / Math.max(w, h));
  return { bw: Math.max(1, Math.round(w * scale)), bh: Math.max(1, Math.round(h * scale)) };
}

// Cosmic — static resolves into the artwork on a reduced-resolution buffer.
// Most expensive strategy; the reduced buffer + typed-array cell state keep
// per-frame cost to two canvas ops (putImageData, then one scaled drawImage).
export default {
  id: "noise",
  accumulative: false,
  init({ ctx, img, w, h, rng }) {
    const { bw, bh } = bufferSize(w, h);
    const cellCount = bw * bh;

    const sample = createOffscreen(bw, bh);
    sample.ctx.drawImage(img, 0, 0, bw, bh);
    const sourceData = sample.ctx.getImageData(0, 0, bw, bh);

    let rSum = 0;
    let gSum = 0;
    let bSum = 0;
    for (let i = 0; i < sourceData.data.length; i += 4) {
      rSum += sourceData.data[i];
      gSum += sourceData.data[i + 1];
      bSum += sourceData.data[i + 2];
    }
    const dominant = [rSum / cellCount, gSum / cellCount, bSum / cellCount];

    const buffer = createOffscreen(bw, bh);

    return {
      ctx,
      w,
      h,
      bw,
      bh,
      cellCount,
      sourceData,
      dominant,
      rng,
      resolved: new Uint8Array(cellCount),
      order: rng.shuffle(Array.from({ length: cellCount }, (_, i) => i)),
      cursor: 0,
      resolvedCount: 0,
      frameCount: 0,
      noiseCache: null,
      buffer,
      outData: buffer.ctx.createImageData(bw, bh),
    };
  },
  draw(state, progress) {
    const { ctx, w, h, bw, bh, cellCount, sourceData, dominant, resolved, order, rng, buffer, outData } = state;

    if (progress >= 1) {
      resolved.fill(1);
      state.resolvedCount = cellCount;
    } else {
      const targetResolved = Math.round(progress * cellCount);
      let cursor = state.cursor;
      while (state.resolvedCount < targetResolved && cursor < order.length) {
        const idx = order[cursor++];
        if (!resolved[idx]) {
          resolved[idx] = 1;
          state.resolvedCount++;
        }
      }
      state.cursor = cursor;

      // Occasional backslide reads as decoding rather than fading.
      const backslideCount = Math.floor(state.resolvedCount * BACKSLIDE_FRAC);
      for (let i = 0; i < backslideCount; i++) {
        const idx = Math.floor(rng.next() * cellCount);
        if (resolved[idx]) {
          resolved[idx] = 0;
          state.resolvedCount--;
        }
      }
    }

    state.frameCount++;
    if (!state.noiseCache || state.frameCount % NOISE_REGEN_EVERY === 0) {
      const cache = state.noiseCache || new Float32Array(cellCount * 3);
      for (let i = 0; i < cellCount; i++) {
        const n = rng.next();
        cache[i * 3] = dominant[0] * 0.5 + n * 255 * 0.5;
        cache[i * 3 + 1] = dominant[1] * 0.5 + n * 255 * 0.5;
        cache[i * 3 + 2] = dominant[2] * 0.5 + n * 255 * 0.5;
      }
      state.noiseCache = cache;
    }
    const noiseCache = state.noiseCache;

    for (let i = 0; i < cellCount; i++) {
      const o = i * 4;
      if (resolved[i]) {
        outData.data[o] = sourceData.data[o];
        outData.data[o + 1] = sourceData.data[o + 1];
        outData.data[o + 2] = sourceData.data[o + 2];
      } else {
        outData.data[o] = noiseCache[i * 3];
        outData.data[o + 1] = noiseCache[i * 3 + 1];
        outData.data[o + 2] = noiseCache[i * 3 + 2];
      }
      outData.data[o + 3] = 255;
    }

    buffer.ctx.putImageData(outData, 0, 0);
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, w, h);
    ctx.drawImage(buffer.canvas, 0, 0, bw, bh, 0, 0, w, h);
  },
};
