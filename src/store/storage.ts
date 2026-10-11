import { createMMKV } from 'react-native-mmkv';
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
