import { createRng } from "../rng.js";
import diffusion from "./diffusion.js";
import paintRemoval from "./paint-removal.js";
import fragments from "./fragments.js";
import pixelate from "./pixelate.js";
import noise from "./noise.js";
import organicMask from "./organic-mask.js";

export const STRATEGIES = {
  diffusion,
  "paint-removal": paintRemoval,
  fragments,
  pixelate,
  noise,
  "organic-mask": organicMask,
};

const TRANSITION_MS = 700;

function prefersReducedMotion() {
  return typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
}

function easeOut(t) {
  return t * (2 - t);
}

// One canvas, one controller per session. Steps in, animates ~700ms, then
// cancels its rAF loop and sits at zero CPU until the next syncTo().
export function createController(canvas) {
  const ctx = canvas.getContext("2d");
  let strategy = null;
  let state = null;
  let lastProgress = 0;
  let rafHandle = null;

  function stopAnimation() {
    if (rafHandle != null) {
      cancelAnimationFrame(rafHandle);
      rafHandle = null;
    }
  }

  function load({ strategyId, img, w, h, seed }) {
    stopAnimation();
    strategy = STRATEGIES[strategyId];
    if (!strategy) throw new Error(`reveal: unknown strategy "${strategyId}"`);

    canvas.width = w;
    canvas.height = h;
    ctx.clearRect(0, 0, w, h);

    const rng = createRng(seed);
    state = strategy.init({ ctx, img, w, h, rng });
    lastProgress = 0;
    strategy.draw(state, 0);
  }

  function syncTo(progress, { animate = true } = {}) {
    if (!strategy || !state) return;
    const target = Math.min(1, Math.max(0, progress));
    stopAnimation();

    if (!animate || prefersReducedMotion() || target === lastProgress) {
      strategy.draw(state, target);
      lastProgress = target;
      return;
    }

    const start = lastProgress;
    const startTime = performance.now();

    const frame = (now) => {
      const t = Math.min(1, (now - startTime) / TRANSITION_MS);
      strategy.draw(state, start + (target - start) * easeOut(t));
      if (t < 1) {
        rafHandle = requestAnimationFrame(frame);
      } else {
        lastProgress = target;
        rafHandle = null;
      }
    };

    rafHandle = requestAnimationFrame(frame);
  }

  function destroy() {
    stopAnimation();
    strategy = null;
    state = null;
  }

  return { load, syncTo, destroy };
}
