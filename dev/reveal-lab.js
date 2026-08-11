import { createController, STRATEGIES } from "../src/reveal/index.js";
import { seedFor } from "../src/rng.js";
import { loadManifest, detectAvifSupport } from "../src/art.js";

// Fixed so reloading the lab reproduces identical output per artwork.
const FIXED_SESSION_SEED = 1;

const grid = document.getElementById("grid");
const artworkSelect = document.getElementById("artwork");
const slider = document.getElementById("slider");
const progressReadout = document.getElementById("progress-readout");
const frameReadout = document.getElementById("frame-readout");
const screenshotBtn = document.getElementById("screenshot30");

const panels = new Map();
for (const id of Object.keys(STRATEGIES)) {
  const figure = document.createElement("figure");
  const canvas = document.createElement("canvas");
  const caption = document.createElement("figcaption");
  caption.textContent = id;
  figure.append(canvas, caption);
  grid.append(figure);
  panels.set(id, createController(canvas));
}

let manifest;
let format;

async function loadArtwork(artworkId) {
  const art = manifest.artworks.find((a) => a.id === artworkId);
  const img = new Image();
  img.src = art.src[format];
  await img.decode();

  const seed = seedFor(art.id, FIXED_SESSION_SEED);
  for (const [id, controller] of panels) {
    controller.load({ strategyId: id, img, w: art.w, h: art.h, seed });
  }
}

function renderAll(progress, animate) {
  for (const controller of panels.values()) {
    controller.syncTo(progress, { animate });
  }
}

let frameTimes = [];
let trackingUntil = 0;
let rafActive = false;

function trackFrameTime() {
  trackingUntil = performance.now() + 900;
  if (rafActive) return;
  rafActive = true;
  let last = performance.now();

  function loop(now) {
    frameTimes.push(now - last);
    last = now;
    if (frameTimes.length > 30) frameTimes.shift();
    const avg = frameTimes.reduce((a, b) => a + b, 0) / frameTimes.length;
    frameReadout.textContent = `${avg.toFixed(1)}ms (${Math.round(1000 / avg)}fps)`;
    if (now < trackingUntil) {
      requestAnimationFrame(loop);
    } else {
      rafActive = false;
      frameTimes = [];
      frameReadout.textContent = "idle";
    }
  }
  requestAnimationFrame(loop);
}

slider.addEventListener("input", () => {
  const progress = Number(slider.value) / 1000;
  progressReadout.textContent = progress.toFixed(3);
  renderAll(progress, true);
  trackFrameTime();
});

artworkSelect.addEventListener("change", async () => {
  await loadArtwork(artworkSelect.value);
  renderAll(Number(slider.value) / 1000, false);
});

screenshotBtn.addEventListener("click", () => {
  slider.value = 300;
  progressReadout.textContent = "0.300";
  renderAll(0.3, false);
});

async function boot() {
  const [loadedManifest, avifOk] = await Promise.all([loadManifest(), detectAvifSupport()]);
  manifest = loadedManifest;
  format = avifOk ? "avif" : "webp";

  for (const art of manifest.artworks) {
    const opt = document.createElement("option");
    opt.value = art.id;
    opt.textContent = `${art.id} (${art.orientation})`;
    artworkSelect.append(opt);
  }

  await loadArtwork(manifest.artworks[0].id);
  renderAll(0, false);
}

boot();

// Exposed for scripted/automated verification (rAF-driven transitions can't
// be exercised without a composited viewport). Not used by the lab UI itself.
window.__revealLab = {
  panels,
  setAllInstant(progress) {
    for (const controller of panels.values()) controller.syncTo(progress, { animate: false });
  },
};
