import { createMMKV } from 'react-native-mmkv';

export const storage = createMMKV({ id: 'orage-storage' });

export function getJSON<T>(key: string): T | undefined {
  const raw = storage.getString(key);
  return raw ? (JSON.parse(raw) as T) : undefined;
}

export function setJSON<T>(key: string, value: T): void {
  storage.set(key, JSON.stringify(value));
}

export function removeKey(key: string): void {
  storage.remove(key);
}
