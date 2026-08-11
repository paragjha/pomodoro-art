import { getState, setState } from "./state.js";

const DEFAULT_DURATIONS = { focusMin: 25, shortBreakMin: 5, longBreakMin: 15 };

let durations = { ...DEFAULT_DURATIONS };

export function configureDurations(next) {
  durations = { ...durations, ...next };
}

export function focusDurationMs() {
  return durations.focusMin * 60 * 1000;
}

export function breakDurationMs() {
  const { focusCount } = getState();
  const isLong = focusCount > 0 && focusCount % 4 === 0;
  return (isLong ? durations.longBreakMin : durations.shortBreakMin) * 60 * 1000;
}

// Timestamps, never accumulate in a setInterval callback — background tabs
// throttle timers and the count would drift over a 25-minute session.
export function elapsedMs(now = Date.now()) {
  const { startedAt, pausedMs, pausedAt } = getState();
  if (!startedAt) return 0;
  const openPause = pausedAt ? now - pausedAt : 0;
  return Math.max(0, now - startedAt - pausedMs - openPause);
}

export function phaseDurationMs() {
  const { phase } = getState();
  return phase === "break" ? breakDurationMs() : focusDurationMs();
}

export function timeFraction(now = Date.now()) {
  const total = phaseDurationMs();
  if (total <= 0) return 1;
  return Math.min(1, elapsedMs(now) / total);
}

export function startFocus({ vibe, artworkId, sessionSeed }) {
  setState({
    phase: "focus",
    vibe,
    artworkId,
    sessionSeed,
    startedAt: Date.now(),
    pausedMs: 0,
    pausedAt: null,
  });
}

export function pause() {
  const { phase } = getState();
  if (phase !== "focus") return;
  setState({ phase: "paused", pausedAt: Date.now() });
}

export function resume() {
  const { phase, pausedMs, pausedAt } = getState();
  if (phase !== "paused") return;
  setState({
    phase: "focus",
    pausedMs: pausedMs + (Date.now() - pausedAt),
    pausedAt: null,
  });
}

// Abandonment: no partial credit. The artwork/seed are discarded, not persisted.
export function abandon() {
  setState({
    phase: "idle",
    vibe: null,
    artworkId: null,
    sessionSeed: null,
    startedAt: null,
    pausedMs: 0,
    pausedAt: null,
  });
}

export function completeFocus() {
  setState({ phase: "complete" });
}

export function startBreak() {
  const { focusCount } = getState();
  setState({
    phase: "break",
    focusCount: focusCount + 1,
    startedAt: Date.now(),
    pausedMs: 0,
    pausedAt: null,
  });
}

export function endBreak() {
  setState({
    phase: "idle",
    vibe: null,
    artworkId: null,
    sessionSeed: null,
    startedAt: null,
    pausedMs: 0,
    pausedAt: null,
  });
}

let intervalHandle = null;
let tickCallback = null;

function handleVisibilityChange() {
  if (document.visibilityState === "visible") {
    tickCallback?.({ resync: true });
  }
}

// setInterval exists only to trigger a repaint — it never adds to a counter.
export function startClock(callback) {
  tickCallback = callback;
  stopClock();
  intervalHandle = setInterval(() => tickCallback?.({ resync: false }), 1000);
  document.addEventListener("visibilitychange", handleVisibilityChange);
}

export function stopClock() {
  if (intervalHandle) clearInterval(intervalHandle);
  intervalHandle = null;
  document.removeEventListener("visibilitychange", handleVisibilityChange);
}
