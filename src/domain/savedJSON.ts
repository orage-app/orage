// A saved value read back: unreadable text (a truncated write, a bad migration) comes back as
// not ok instead of throwing, since the stores read at import and a throw there would crash
// every launch.
export type SavedRead<T> = { ok: true; value: T | undefined } | { ok: false };

export function parseSavedJSON<T>(raw: string | undefined): SavedRead<T> {
  if (!raw) return { ok: true, value: undefined };
  try {
    return { ok: true, value: JSON.parse(raw) as T };
  } catch {
    return { ok: false };
  }
}

// Where an unreadable value is set aside, so the data stays recoverable.
export function corruptCopyKey(key: string): string {
  return `${key}.corrupt`;
}
