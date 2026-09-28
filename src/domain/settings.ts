import { addDays } from './dateMath';
import { CurrentCycle, CycleRecord, CycleSettings, DayLog } from './types';

export type LengthKind = 'storm' | 'cycle';

// Limits for the Settings steppers, in days.
export const LENGTH_BOUNDS: Record<LengthKind, { min: number; max: number }> = {
  storm: { min: 1, max: 10 },
  cycle: { min: 18, max: 60 },
};

export function clampLength(kind: LengthKind, days: number): number {
  const { min, max } = LENGTH_BOUNDS[kind];
  return Math.min(max, Math.max(min, Math.round(days)));
}

export interface DateBounds {
  min?: string; // undefined: no earlier limit
  max: string;
}

// The current storm's start can move, but not into the future, not past the day it
// cleared, and not back into the previous cycle (after that storm's start and end).
export function getStormStartBounds(currentCycle: CurrentCycle, history: CycleRecord[], todayISO: string): DateBounds {
  const endLimit = currentCycle.periodEndDate;
  const max = endLimit && endLimit < todayISO ? endLimit : todayISO;

  const previous = history[history.length - 1];
  if (!previous) return { max };
  const previousLast =
    previous.periodEndDate && previous.periodEndDate > previous.periodStartDate
      ? previous.periodEndDate
      : previous.periodStartDate;
  return { min: addDays(previousLast, 1), max };
}

export function clampDate(dateISO: string, bounds: DateBounds): string {
  if (bounds.min && dateISO < bounds.min) return bounds.min;
  return dateISO > bounds.max ? bounds.max : dateISO;
}

export interface OrageExport {
  app: 'orage';
  formatVersion: 1;
  exportedAt: string;
  settings: CycleSettings | null;
  currentCycle: CurrentCycle | null;
  history: CycleRecord[];
  journal: DayLog[];
  lightRainDays: string[]; // days marked "Light rain" (not a storm)
}

export function buildExport(
  settings: CycleSettings | null,
  currentCycle: CurrentCycle | null,
  history: CycleRecord[],
  logsByDate: Record<string, DayLog>,
  exportedAt: string,
  lightRainDays: string[] = []
): OrageExport {
  const journal = Object.values(logsByDate).sort((a, b) => a.date.localeCompare(b.date));
  return { app: 'orage', formatVersion: 1, exportedAt, settings, currentCycle, history, journal, lightRainDays };
}
