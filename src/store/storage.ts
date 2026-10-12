import { createMMKV } from 'react-native-mmkv';
import type { Checked } from '../domain/dataValidation';
import { corruptCopyKey, parseSavedJSON } from '../domain/savedJSON';

export const storage = createMMKV({ id: 'orage-storage' });

// An unreadable value is moved aside (`<key>.corrupt`) and read as missing, so the app still opens.
export function getJSON<T>(key: string): T | undefined {
  const raw = storage.getString(key);
  const read = parseSavedJSON<T>(raw);
  if (read.ok) return read.value;
  storage.set(corruptCopyKey(key), raw as string);
  storage.remove(key);
  return undefined;
}

// Keeps the saved value as it is (`<key>.corrupt`) before part of it is dropped, so it stays recoverable.
export function setAside(key: string): void {
  const raw = storage.getString(key);
  if (raw !== undefined) storage.set(corruptCopyKey(key), raw);
}

// Saves a checked value back when checking changed it (a repair, a dropped part); none removes the key.
export function saveChecked<T>(key: string, value: T | undefined): void {
  if (value === undefined) {
    storage.remove(key);
    return;
  }
  const text = JSON.stringify(value);
  if (storage.getString(key) !== text) storage.set(key, text);
}

// A saved value through its check (domain/dataValidation): what can't be used is dropped, the
// original set aside first, and the cleaned value saved back so the check repairs it once.
export function getCheckedJSON<T>(key: string, check: (saved: unknown) => Checked<T>): T | undefined {
  const saved = getJSON<unknown>(key);
  if (saved === undefined) return undefined;
  const { value, dropped } = check(saved);
  if (dropped) setAside(key);
  saveChecked(key, value);
  return value;
}

export function setJSON<T>(key: string, value: T): void {
  storage.set(key, JSON.stringify(value));
}

export function removeKey(key: string): void {
  storage.remove(key);
}

// Every key, including set-aside copies.
export function removeAllKeys(): void {
  storage.clearAll();
}
