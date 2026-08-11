const DURATION_PRESETS = [15, 25, 45, 60];

function formatClock(ms) {
  const totalSec = Math.ceil(ms / 1000);
  const min = Math.floor(totalSec / 60)
    .toString()
    .padStart(2, "0");
  const sec = (totalSec % 60).toString().padStart(2, "0");
  return `${min}:${sec}`;
}

function minutesRemaining(ms) {
  return Math.ceil(ms / 60000);
}

export function mount(root) {
  root.innerHTML = `
    <canvas class="art-canvas" data-el="canvas"></canvas>

    <div class="idle-picker" data-el="idle-picker">
      <div class="duration-picker" data-el="durations"></div>
      <div class="vibe-picker" data-el="vibes"></div>
      <button type="button" class="ghost-btn" data-action="gallery">Gallery</button>
    </div>

    <div class="control-cluster" data-el="cluster" hidden>
      <p class="phase-label" data-el="phase"></p>
      <p class="clock" data-el="clock"></p>
      <div class="pill" data-el="pill">
        <button type="button" class="pill-btn" data-action="pause-resume" aria-label="Pause"></button>
        <canvas class="waveform" data-el="waveform" width="72" height="24"></canvas>
      </div>
    </div>
    <button type="button" class="stop-btn" data-action="stop" hidden aria-label="Stop session">&times;</button>

    <p class="title-reveal" data-el="title"></p>
    <p class="sr-only" data-el="clock-announce" aria-live="polite"></p>
  `;

  return {
    canvas: root.querySelector('[data-el="canvas"]'),
    idlePicker: root.querySelector('[data-el="idle-picker"]'),
    durationsEl: root.querySelector('[data-el="durations"]'),
    vibesEl: root.querySelector('[data-el="vibes"]'),
    galleryBtn: root.querySelector('[data-action="gallery"]'),
    cluster: root.querySelector('[data-el="cluster"]'),
    phaseEl: root.querySelector('[data-el="phase"]'),
    clockEl: root.querySelector('[data-el="clock"]'),
    pill: root.querySelector('[data-el="pill"]'),
    pauseResumeBtn: root.querySelector('[data-action="pause-resume"]'),
    waveformCanvas: root.querySelector('[data-el="waveform"]'),
    stopBtn: root.querySelector('[data-action="stop"]'),
    titleEl: root.querySelector('[data-el="title"]'),
    clockAnnounceEl: root.querySelector('[data-el="clock-announce"]'),
    lastAnnouncedMinute: null,
  };
}

export function renderDurations(refs, { selected, onPick, disabled }) {
  refs.durationsEl.innerHTML = "";
  for (const minutes of DURATION_PRESETS) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.textContent = `${minutes}m`;
    btn.className = "duration-btn";
    btn.classList.toggle("selected", minutes === selected);
    btn.disabled = disabled;
    btn.addEventListener("click", () => onPick(minutes));
    refs.durationsEl.appendChild(btn);
  }
}

export function renderVibes(refs, { vibes, onPick, disabled }) {
  refs.vibesEl.innerHTML = "";
  for (const [id, meta] of Object.entries(vibes)) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.textContent = `${meta.label} (${meta.collected}/${meta.total})`;
    btn.disabled = disabled;
    btn.addEventListener("click", () => onPick(id));
    refs.vibesEl.appendChild(btn);
  }
}

export function render(refs, { phase, remainingMs, loading, galleryOpen }) {
  refs.phaseEl.textContent = loading ? "loading" : phase;
  const clockText = formatClock(remainingMs);
  refs.clockEl.textContent = clockText;

  const minutes = minutesRemaining(remainingMs);
  if (minutes !== refs.lastAnnouncedMinute) {
    refs.lastAnnouncedMinute = minutes;
    refs.clockAnnounceEl.textContent = `${phase}, ${minutes} minute${minutes === 1 ? "" : "s"} remaining`;
  }

  const idle = phase === "idle";
  const running = phase === "focus" || phase === "paused";

  refs.idlePicker.hidden = !idle || galleryOpen;
  refs.cluster.hidden = idle;
  refs.stopBtn.hidden = !running;
  const isPaused = phase === "paused";
  refs.pauseResumeBtn.textContent = isPaused ? "▶" : "⏸";
  refs.pauseResumeBtn.setAttribute("aria-label", isPaused ? "Resume" : "Pause");
}

export function dockCluster(refs) {
  refs.cluster.classList.add("docked");
}

export function undockCluster(refs) {
  refs.cluster.classList.remove("docked");
}

export function showTitle(refs, text) {
  refs.titleEl.textContent = text;
  refs.titleEl.classList.add("visible");
}

export function hideTitle(refs) {
  refs.titleEl.classList.remove("visible");
}
