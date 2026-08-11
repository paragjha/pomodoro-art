const KEY = "pomodoro-art:v1";
const VERSION = 1;

function defaultData() {
  return {
    version: VERSION,
    collection: {},
    settings: { focusMin: 25, shortBreakMin: 5, longBreakMin: 15, reducedMotion: null },
    lastSeen: {},
  };
}

// Private-mode browsers throw on write; parse failures or an unknown schema
// version start fresh rather than crash. In-flight session state is never
// persisted here — an interrupted session is abandoned by design.
export function load() {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return defaultData();
    const parsed = JSON.parse(raw);
    if (parsed.version !== VERSION) return defaultData();
    return parsed;
  } catch {
    return defaultData();
  }
}

export function save(data) {
  try {
    localStorage.setItem(KEY, JSON.stringify(data));
    return true;
  } catch {
    return false;
  }
}

export function exportJson(data) {
  return JSON.stringify(data, null, 2);
}

export function importJson(text) {
  const parsed = JSON.parse(text);
  if (parsed.version !== VERSION) {
    throw new Error(`unsupported schema version: ${parsed.version}`);
  }
  return parsed;
}
