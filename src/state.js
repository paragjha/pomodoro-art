const state = {
  phase: "idle", // 'idle' | 'focus' | 'paused' | 'break' | 'complete'
  vibe: null,
  artworkId: null,
  sessionSeed: null,
  startedAt: null, // epoch ms
  pausedMs: 0, // accumulated
  pausedAt: null,
  focusCount: 0, // for long-break cadence
  collection: {}, // { [artworkId]: { collectedAt, count } }
};

const listeners = new Set();

export function getState() {
  return state;
}

export function setState(patch) {
  Object.assign(state, patch);
  for (const listener of listeners) listener(state);
}

export function subscribe(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}
