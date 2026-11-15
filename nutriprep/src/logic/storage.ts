// Tiny helpers for reading/writing JSON to the browser's localStorage.
//
// Both functions are defensive: a missing key, corrupted/invalid JSON, or a
// storage that's full or disabled must never crash the app — they just fall
// back to the default (read) or silently skip (write).

export function loadJSON<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key)
    if (raw === null) return fallback
    return JSON.parse(raw) as T
  } catch {
    return fallback
  }
}

export function saveJSON(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value))
  } catch {
    // Ignore write failures (storage full, disabled, private mode, etc.).
  }
}
