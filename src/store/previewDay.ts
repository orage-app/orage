import { useSyncExternalStore } from 'react';
import type { PaintingId } from '../content/skies';

// Dev builds only: Home and Season can show another day than today, and another of its paintings
// (the day preview bar, src/dev/DayPreviewBar). Release builds never set it, so it stays on today.
// Display only: anything that saves (a storm, light rain, the journal) keeps the real today.
export interface PreviewDay {
  offsetDays: number; // days from the real today
  painting: PaintingId | null; // one of the day's paintings in place of the date's own pick
}

const TODAY: PreviewDay = { offsetDays: 0, painting: null };
let state: PreviewDay = TODAY;
const listeners = new Set<() => void>();

export function setPreviewDay(next: PreviewDay) {
  state = next;
  listeners.forEach((listener) => listener());
}

export function resetPreviewDay() {
  setPreviewDay(TODAY);
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function getSnapshot() {
  return state;
}

export function usePreviewDay(): PreviewDay {
  return useSyncExternalStore(subscribe, getSnapshot);
}
