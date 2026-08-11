let manifestPromise = null;
export function loadAudioManifest() {
  if (!manifestPromise) {
    manifestPromise = fetch("/audio-manifest.json")
      .then((r) => (r.ok ? r.json() : { tracks: [] }))
      .catch(() => ({ tracks: [] }));
  }
  return manifestPromise;
}

let audioEl = null;
let audioCtx = null;
let analyser = null;
let dataArray = null;
let rafHandle = null;
let hasTrack = false;

function ensureElement() {
  if (audioEl) return;
  audioEl = new Audio();
  audioEl.loop = true;
  audioEl.preload = "none";
}

// Resolves once the manifest is checked. `hasTrack` stays false (silent,
// no-op play/pause) until public/audio-manifest.json lists a real track —
// the rest of the app works identically either way.
export async function init() {
  ensureElement();
  const manifest = await loadAudioManifest();
  const track = manifest.tracks?.[0];
  hasTrack = Boolean(track);
  if (track) audioEl.src = track.src;
  return hasTrack;
}

function ensureAnalyser() {
  if (analyser || !hasTrack) return;
  const Ctx = window.AudioContext || window.webkitAudioContext;
  audioCtx = new Ctx();
  const source = audioCtx.createMediaElementSource(audioEl);
  analyser = audioCtx.createAnalyser();
  analyser.fftSize = 32;
  dataArray = new Uint8Array(analyser.frequencyBinCount);
  source.connect(analyser);
  analyser.connect(audioCtx.destination);
}

export function play() {
  if (!hasTrack) return;
  ensureAnalyser();
  if (audioCtx.state === "suspended") audioCtx.resume();
  audioEl.play().catch(() => {});
}

export function pause() {
  audioEl?.pause();
}

export function isPlaying() {
  return hasTrack && audioEl != null && !audioEl.paused;
}

// Ties directly to playback: starts only while music is actually running,
// and the caller must call stopWaveform when playback stops. This is the
// one place the app runs a continuous rAF loop (docs/06-design.md).
export function startWaveform(canvas) {
  stopWaveform();
  if (!hasTrack) return;
  const ctx = canvas.getContext("2d");
  const w = canvas.width;
  const h = canvas.height;
  const barCount = 5;
  const gap = 2;
  const barW = (w - gap * (barCount - 1)) / barCount;

  function draw() {
    if (!analyser) return;
    analyser.getByteFrequencyData(dataArray);
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = "currentColor";
    const step = Math.floor(dataArray.length / barCount) || 1;
    for (let i = 0; i < barCount; i++) {
      const level = dataArray[i * step] / 255;
      const barH = Math.max(2, level * h);
      ctx.fillRect(i * (barW + gap), h - barH, barW, barH);
    }
    rafHandle = requestAnimationFrame(draw);
  }
  rafHandle = requestAnimationFrame(draw);
}

export function stopWaveform() {
  if (rafHandle != null) cancelAnimationFrame(rafHandle);
  rafHandle = null;
}
