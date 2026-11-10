import type { ReminderPrefs, RemindersOffered } from './reminders';
import { CurrentCycle, CycleRecord, CycleSettings, DayLog } from './types';
import { t } from '../i18n';
import type { LanguagePref } from '../i18n';

export type LengthKind = 'storm' | 'cycle';

// Limits for the onboarding and Settings steppers, in days. Cycles go up to 180 (about two storms
// a year): logged cycles are never capped, so the answer shouldn't be either (docs/features/forecast.md §7.4).
export const LENGTH_BOUNDS: Record<LengthKind, { min: number; max: number }> = {
  storm: { min: 1, max: 10 },
  cycle: { min: 18, max: 180 },
};

export function clampLength(kind: LengthKind, days: number): number {
  const { min, max } = LENGTH_BOUNDS[kind];
  return Math.min(max, Math.max(min, Math.round(days)));
}

// Settings with a new length from a stepper; a cycle length set by hand replaces "It varies a lot".
export function withLength(settings: CycleSettings, kind: LengthKind, days: number): CycleSettings {
  if (kind === 'storm') return { ...settings, averagePeriodLength: days };
  const { cycleVaries: _varies, ...rest } = settings;
  return { ...rest, averageCycleLength: days };
}

// A cycle's stepper moves a day at a time up to 45 days, then 5, then 10 from 90, so a long
// cycle is a few taps away.
function cycleStep(days: number): number {
  return days >= 90 ? 10 : days >= 45 ? 5 : 1;
}

// One stepper tap from days, up (1) or down (-1), landing on a whole step and within bounds.
export function stepLength(kind: LengthKind, days: number, direction: 1 | -1): number {
  if (kind === 'storm') return clampLength(kind, days + direction);
  const step = cycleStep(direction === 1 ? days : days - 1);
  const next = direction === 1 ? Math.floor((days + step) / step) * step : Math.ceil((days - step) / step) * step;
  return clampLength(kind, next);
}

// Which lengths Settings lets you change: days between storms while the onboarding answer still
// leads the forecast; the storm length too, until a storm's length has been logged as well (it
// still uses the answer until then).
export function getEditableLengths(isFromHistory: boolean, stormsLearnedFrom: number): Record<LengthKind, boolean> {
  return { cycle: !isFromHistory, storm: !(isFromHistory && stormsLearnedFrom > 0) };
}

// The note under a length learned from the log: "Learned from your last 3 storms".
export function learnedNote(count: number): string {
  return t('settings.learnedFrom', { count });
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

// The Forecast's two views; it reopens on the one last picked.
export const FORECAST_VIEWS = ['list', 'calendar'] as const;
export type ForecastView = (typeof FORECAST_VIEWS)[number];

// The choices kept beside the data: reminders, the Forecast's view (review N11) and the language
// picked in Settings (files exported before it read as « Automatic »).
export interface ExportPrefs {
  reminders: ReminderPrefs;
  remindersOffered: RemindersOffered;
  forecastView: ForecastView;
  language?: LanguagePref;
}

export interface OrageExport {
  app: 'orage';
  formatVersion: 1;
  exportedAt: string;
  settings: CycleSettings; // an export always holds a log: it lives past onboarding, and a file
  currentCycle: CurrentCycle; // without either is refused on import (readBackup)
  history: CycleRecord[];
  journal: DayLog[];
  lightRainDays: string[]; // days marked "Light rain" (not a storm)
  prefs?: ExportPrefs; // added within format 1: older files don't have it
}

export interface ExportSource {
  settings: CycleSettings;
  currentCycle: CurrentCycle;
  history: CycleRecord[];
  logsByDate: Record<string, DayLog>;
  lightRainDays: string[];
  prefs: ExportPrefs;
}

export function buildExport(source: ExportSource, exportedAt: string): OrageExport {
  const { settings, currentCycle, history, logsByDate, lightRainDays, prefs } = source;
  const journal = Object.values(logsByDate).sort((a, b) => a.date.localeCompare(b.date));
  return { app: 'orage', formatVersion: 1, exportedAt, settings, currentCycle, history, journal, lightRainDays, prefs };
}
