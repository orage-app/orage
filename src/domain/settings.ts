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

export function clampDate(dateISO: string, bounds: DateBounds): string {
  if (bounds.min && dateISO < bounds.min) return bounds.min;
  return dateISO > bounds.max ? bounds.max : dateISO;
}

// Export files are named by day, so the app can find and remove the ones it wrote.
const EXPORT_FILE_PREFIX = 'orage-export-';

export function getExportFileName(dayISO: string): string {
  return `${EXPORT_FILE_PREFIX}${dayISO}.json`;
}

export function isExportFileName(name: string): boolean {
  return name.startsWith(EXPORT_FILE_PREFIX) && name.endsWith('.json');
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
