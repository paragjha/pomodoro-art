import "./styles.css";
import { getState, subscribe } from "./state.js";
import * as timer from "./timer.js";
import * as ui from "./ui.js";
import * as storage from "./storage.js";
import * as art from "./art.js";
import * as gallery from "./gallery.js";
import * as music from "./music.js";
import { createController } from "./reveal/index.js";
import { seedFor } from "./rng.js";
import { timeToReveal } from "./curve.js";

const STEP_COUNT = 60; // roughly one step per 25s of a 25-minute focus session
const DOCK_DELAY_MS = 2500; // deliberate "session started" beat before the chrome recedes
const DEFAULT_FOCUS_MIN = 25;

const root = document.getElementById("app");
const refs = ui.mount(root);
const reveal = createController(refs.canvas);

const galleryView = document.createElement("div");
galleryView.className = "gallery-view";
galleryView.hidden = true;
root.appendChild(galleryView);

const data = storage.load();
let manifest = null;
let format = "webp";
let loading = false;
let currentArtwork = null;
let lastSyncedStep = -1;
let galleryError = "";
let galleryOpen = false;
let selectedFocusMin = DEFAULT_FOCUS_MIN;
let dockTimeoutHandle = null;

function remainingMs() {
  return Math.max(0, timer.phaseDurationMs() - timer.elapsedMs());
}

function repaint() {
  ui.render(refs, { phase: getState().phase, remainingMs: remainingMs(), loading, galleryOpen });
}

function refreshVibePicker() {
  if (!manifest) return;
  ui.renderVibes(refs, {
    vibes: art.vibeCounts(manifest, data.collection),
    onPick: pickVibe,
    disabled: loading,
  });
}

function refreshDurationPicker() {
  ui.renderDurations(refs, { selected: selectedFocusMin, onPick: pickDuration, disabled: loading });
}

function pickDuration(minutes) {
  if (loading) return;
  selectedFocusMin = minutes;
  refreshDurationPicker();
}

function stopSessionChrome() {
  clearTimeout(dockTimeoutHandle);
  ui.undockCluster(refs);
  ui.hideTitle(refs);
  music.pause();
  music.stopWaveform();
}

// The artwork is collected the instant a session completes — this is the
// whole incentive structure, so it must never depend on anything after this
// point (no further UI step required to "claim" it).
function collectCurrentArtwork() {
  if (!currentArtwork) return;
  const existing = data.collection[currentArtwork.id];
  data.collection[currentArtwork.id] = { collectedAt: Date.now(), count: (existing?.count || 0) + 1 };
  data.lastSeen[currentArtwork.vibe] = currentArtwork.id;
  storage.save(data);
}

function tick({ resync } = {}) {
  const { phase } = getState();

  if (phase === "focus") {
    const fraction = timer.timeFraction();
    if (fraction >= 1) {
      reveal.syncTo(1, { animate: false });
      collectCurrentArtwork();
      if (currentArtwork) ui.showTitle(refs, currentArtwork.title);
      music.pause();
      music.stopWaveform();
      timer.completeFocus();
      return;
    }
    const step = Math.floor(fraction * STEP_COUNT);
    if (resync || step !== lastSyncedStep) {
      reveal.syncTo(timeToReveal(fraction), { animate: !resync });
      lastSyncedStep = step;
    }
    repaint();
    return;
  }

  if (phase === "complete") {
    timer.startBreak();
    return;
  }

  if (phase === "break") {
    if (timer.timeFraction() >= 1) {
      timer.endBreak();
      currentArtwork = null;
      clearTimeout(dockTimeoutHandle);
      ui.undockCluster(refs);
      ui.hideTitle(refs);
      refreshVibePicker();
      return;
    }
    repaint();
    return;
  }

  repaint();
}

subscribe(repaint);

async function pickVibe(vibeId) {
  if (loading || !manifest) return;
  loading = true;
  refreshVibePicker();
  refreshDurationPicker();
  repaint();

  const artwork = art.selectArtwork({
    vibe: vibeId,
    manifest,
    collection: data.collection,
    lastSeenId: data.lastSeen[vibeId],
  });
  const img = await art.loadArtworkImage(artwork, format);

  const sessionSeed = Math.floor(Math.random() * 0xffffffff);
  reveal.load({
    strategyId: manifest.vibes[vibeId].reveal,
    img,
    w: artwork.w,
    h: artwork.h,
    seed: seedFor(artwork.id, sessionSeed),
  });

  currentArtwork = artwork;
  lastSyncedStep = -1;
  loading = false;
  root.style.setProperty("--accent-dynamic", artwork.dominant);

  timer.configureDurations({
    focusMin: selectedFocusMin,
    shortBreakMin: data.settings.shortBreakMin,
    longBreakMin: data.settings.longBreakMin,
  });
  timer.startFocus({ vibe: vibeId, artworkId: artwork.id, sessionSeed });

  music.play();
  music.startWaveform(refs.waveformCanvas);
  clearTimeout(dockTimeoutHandle);
  dockTimeoutHandle = setTimeout(() => ui.dockCluster(refs), DOCK_DELAY_MS);

  // The vibe button that had focus is now hidden — move focus somewhere live.
  refs.pauseResumeBtn.focus();
}

function downloadJson(filename, text) {
  const blob = new Blob([text], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

function renderGalleryView() {
  gallery.render(galleryView, {
    manifest,
    collection: data.collection,
    format,
    error: galleryError,
    onBack: () => {
      galleryOpen = false;
      galleryView.hidden = true;
      repaint();
      refs.galleryBtn.focus();
    },
    onExport: () => {
      downloadJson("pomodoro-art-collection.json", storage.exportJson(data));
    },
    onImport: (file) => {
      const reader = new FileReader();
      reader.onload = () => {
        try {
          const imported = storage.importJson(reader.result);
          data.collection = imported.collection;
          data.settings = imported.settings;
          data.lastSeen = imported.lastSeen;
          storage.save(data);
          galleryError = "";
        } catch (err) {
          galleryError = `Import failed: ${err.message}`;
        }
        refreshVibePicker();
        renderGalleryView();
      };
      reader.readAsText(file);
    },
  });
}

refs.galleryBtn.addEventListener("click", () => {
  galleryOpen = true;
  repaint();
  galleryView.hidden = false;
  renderGalleryView();
  galleryView.querySelector("button").focus();
});

refs.pauseResumeBtn.addEventListener("click", () => {
  const { phase } = getState();
  if (phase === "focus") {
    timer.pause();
    music.pause();
    music.stopWaveform();
  } else if (phase === "paused") {
    timer.resume();
    music.play();
    music.startWaveform(refs.waveformCanvas);
  }
});

// Abandonment: no persistence happens for this session, so there is nothing
// further to discard beyond resetting in-memory state — the seed and any
// partial reveal simply aren't kept anywhere.
refs.stopBtn.addEventListener("click", () => {
  timer.abandon();
  currentArtwork = null;
  stopSessionChrome();
  refreshVibePicker();
  refs.vibesEl.querySelector("button")?.focus();
});

async function boot() {
  const [loadedManifest, avifOk] = await Promise.all([art.loadManifest(), art.detectAvifSupport(), music.init()]);
  manifest = loadedManifest;
  format = avifOk ? "avif" : "webp";

  timer.configureDurations({
    focusMin: selectedFocusMin,
    shortBreakMin: data.settings.shortBreakMin,
    longBreakMin: data.settings.longBreakMin,
  });

  refreshVibePicker();
  refreshDurationPicker();
  repaint();
  timer.startClock(tick);
}

boot();

if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("/sw.js").catch(() => {});
  });
}
