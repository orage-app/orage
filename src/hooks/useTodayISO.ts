import { useSyncExternalStore } from 'react';
import { AppState, NativeEventSubscription } from 'react-native';
import { getTodayISO, msUntilNextLocalDay } from '../domain/dateMath';

// The phone's today, kept fresh while the app stays open: re-read at local midnight and whenever
// the app comes back to the front (timers sleep in the background; the clock or time zone may
// have changed). One shared value, so every screen turns the page together.
let today = getTodayISO();
const listeners = new Set<() => void>();
let timer: ReturnType<typeof setTimeout> | undefined;
let appState: NativeEventSubscription | undefined;

function refresh() {
  const next = getTodayISO();
  if (next !== today) {
    today = next;
    listeners.forEach((listener) => listener());
  }
  clearTimeout(timer);
  timer = setTimeout(refresh, msUntilNextLocalDay(new Date()) + 1000); // a second past, to be safe
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  if (listeners.size === 1) {
    appState = AppState.addEventListener('change', (state) => state === 'active' && refresh());
    refresh();
  }
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0) {
      clearTimeout(timer);
      appState?.remove();
    }
  };
}

function getSnapshot() {
  return today;
}

export const todayStore = { subscribe, getSnapshot };

export function useTodayISO(): string {
  return useSyncExternalStore(subscribe, getSnapshot);
}
