import { getMoodIcon } from '../content/moodIcons';
import { PAINTING_WEATHER, PaintingId } from '../content/skies';
import { addDays } from './dateMath';
import { MAX_MOODS } from './journal';
import {
  DEFAULT_REMINDER_PREFS,
  JOURNAL_FREQUENCIES,
  JOURNAL_TIME_BOUNDS,
  JOURNAL_TIME_STEP_MINUTES,
  JournalFrequency,
  NO_REMINDERS_OFFERED,
  REMINDER_KINDS,
  ReminderPrefs,
  RemindersOffered,
  ReminderTime,
} from './reminders';
import { ONBOARDING_DEFAULTS } from './onboarding';
import { clampLength } from './settings';
import { LegacyJournalSky, repairJournalSky } from './skies';
import { CycleLog, repairCycleLog } from './stormLog';
import { CycleRecord, CycleSettings, DayLog, FlowIntensity, JournalSky, Phase } from './types';

// One check for everything Orage keeps, used on what the app saved (at launch) and on a backup
// being restored (docs/features/export-import.md). Each check returns the value cleaned, in
// today's shape (old skies and storm logs repaired), and whether anything had to be dropped:
// at launch the rest is kept and the original set aside; a backup with anything dropped is refused.
export interface Checked<T> {
  value: T | undefined; // undefined: nothing usable
  dropped: boolean;
}

function kept<T>(value: T): Checked<T> {
  return { value, dropped: false };
}

function unusable<T>(): Checked<T> {
  return { value: undefined, dropped: true };
}

type Fields = Record<string, unknown>;

export function isObject(value: unknown): value is Fields {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

// A real calendar day written as the app writes it ("2026-02-30" isn't one).
export function isISODay(value: unknown): value is string {
  return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) && addDays(value, 0) === value;
}

function isWholeNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value);
}

// Lengths are brought within the steppers' limits (as an older app's could be outside them);
// anything that isn't a number makes the settings unusable.
export function checkSettings(saved: unknown): Checked<CycleSettings> {
  if (!isObject(saved)) return unusable();
  const { averageCycleLength, averagePeriodLength, cycleVaries, keptLongCycles } = saved;
  if (typeof averageCycleLength !== 'number' || !Number.isFinite(averageCycleLength)) return unusable();
  if (typeof averagePeriodLength !== 'number' || !Number.isFinite(averagePeriodLength)) return unusable();

  let dropped = false;
  const settings: CycleSettings = {
    averageCycleLength: clampLength('cycle', averageCycleLength),
    averagePeriodLength: clampLength('storm', averagePeriodLength),
  };
  if (cycleVaries !== undefined) {
    if (typeof cycleVaries === 'boolean') settings.cycleVaries = cycleVaries;
    else dropped = true;
  }
  if (keptLongCycles !== undefined) {
    const days = Array.isArray(keptLongCycles) ? keptLongCycles.filter(isISODay) : [];
    dropped ||= !Array.isArray(keptLongCycles) || days.length !== keptLongCycles.length;
    settings.keptLongCycles = days;
  }
  return { value: settings, dropped };
}

// Settings for a storm log whose settings were lost: onboarding's starting values (the forecast
// learns from the logged storms anyway).
export const FALLBACK_SETTINGS: CycleSettings = {
  averageCycleLength: ONBOARDING_DEFAULTS.cycleLength,
  averagePeriodLength: ONBOARDING_DEFAULTS.stormLength,
};

function checkStorm(saved: unknown): CycleRecord | undefined {
  if (!isObject(saved) || !isISODay(saved.periodStartDate)) return undefined;
  const { periodStartDate, periodEndDate } = saved;
  if (periodEndDate === undefined) return { periodStartDate };
  return isISODay(periodEndDate) ? { periodStartDate, periodEndDate } : undefined;
}

// The current storm and the ones before it, put back in order by the storm rules (repairCycleLog).
// No current storm and nothing before it means no log (the app is at onboarding); a missing or
// unusable current gives way to the latest storm left, so a current key that reads back unreadable
// never deletes the history beside it (pain test MAJ-3).
export function checkCycleLog(savedCurrent: unknown, savedHistory: unknown): Checked<CycleLog> {
  const list = savedHistory ?? [];
  const history = Array.isArray(list) ? list.map(checkStorm).filter((storm): storm is CycleRecord => !!storm) : [];
  const historyDropped = !Array.isArray(list) || history.length !== list.length;
  const currentMissing = savedCurrent === undefined || savedCurrent === null;
  const current = currentMissing ? undefined : checkStorm(savedCurrent);

  if (currentMissing && history.length === 0 && !historyDropped) return { value: undefined, dropped: false };

  const dropped = !current || historyDropped;
  const storms = current ? [...history, current] : history;
  if (storms.length === 0) return unusable();
  return { value: repairCycleLog({ history: storms.slice(0, -1), currentCycle: storms[storms.length - 1] }), dropped };
}

const PHASES: (Phase | 'late')[] = ['menstrual', 'follicular', 'ovulation', 'luteal', 'late'];
const FLOWS: FlowIntensity[] = ['spotting', 'light', 'medium', 'heavy'];

function isStringList(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((item) => typeof item === 'string');
}

// A sky as saved now (a painting id), or as saved before the painting ids (given its painting back).
function checkSky(saved: unknown): JournalSky | undefined {
  if (!isObject(saved) || !PHASES.includes(saved.phase as Phase) || typeof saved.weather !== 'string') return undefined;
  const phase = saved.phase as Phase | 'late';
  if ('painting' in saved) {
    const painting = saved.painting as PaintingId;
    return typeof painting === 'string' && Object.hasOwn(PAINTING_WEATHER, painting)
      ? { painting, phase, weather: saved.weather }
      : undefined;
  }
  if (!isWholeNumber(saved.referenceDay) || !isWholeNumber(saved.variant)) return undefined;
  const legacy: LegacyJournalSky = { referenceDay: saved.referenceDay, variant: saved.variant, phase, weather: saved.weather };
  return repairJournalSky(legacy);
}

// A journal page, with only the fields the app knows. Any field that isn't what the app writes
// (an unknown mood, a painting that doesn't exist…) makes the page unusable.
export function checkDayLog(saved: unknown): DayLog | undefined {
  if (!isObject(saved) || !isISODay(saved.date)) return undefined;
  const { date, sky, mood, notes, skipped, flow, symptoms } = saved;
  const log: DayLog = { date };

  if (sky !== undefined) {
    const checked = checkSky(sky);
    if (!checked) return undefined;
    log.sky = checked;
  }
  if (mood !== undefined) {
    const known = isStringList(mood) && mood.every((id) => getMoodIcon(id) !== undefined);
    if (!known || mood.length > MAX_MOODS || new Set(mood).size !== mood.length) return undefined;
    log.mood = mood;
  }
  if (notes !== undefined) {
    if (typeof notes !== 'string') return undefined;
    log.notes = notes;
  }
  if (skipped !== undefined) {
    if (typeof skipped !== 'boolean') return undefined;
    log.skipped = skipped;
  }
  if (flow !== undefined) {
    if (!FLOWS.includes(flow as FlowIntensity)) return undefined;
    log.flow = flow as FlowIntensity;
  }
  if (symptoms !== undefined) {
    if (!isStringList(symptoms)) return undefined;
    log.symptoms = symptoms;
  }
  return log;
}

export type DayLogsByDate = Record<string, DayLog>;

// Journal pages as the app keeps them, by date. A page filed under another day than its own is dropped.
export function checkDayLogs(saved: unknown): Checked<DayLogsByDate> {
  if (!isObject(saved)) return unusable();
  const logs: DayLogsByDate = {};
  let dropped = false;
  for (const [date, page] of Object.entries(saved)) {
    const log = checkDayLog(page);
    if (log && log.date === date) logs[date] = log;
    else dropped = true;
  }
  return { value: logs, dropped };
}

// Journal pages as a backup lists them, one per day.
export function checkJournal(saved: unknown): Checked<DayLogsByDate> {
  if (!Array.isArray(saved)) return unusable();
  const logs: DayLogsByDate = {};
  let dropped = false;
  for (const page of saved) {
    const log = checkDayLog(page);
    if (log && !logs[log.date]) logs[log.date] = log;
    else dropped = true;
  }
  return { value: logs, dropped };
}

// Days marked "Light rain", in order, each once.
export function checkLightRainDays(saved: unknown): Checked<string[]> {
  if (!Array.isArray(saved)) return unusable();
  const days = [...new Set(saved.filter(isISODay))].sort();
  return { value: days, dropped: days.length !== saved.length };
}

function isJournalTime(value: unknown): value is ReminderTime {
  if (!isObject(value) || !isWholeNumber(value.hour) || !isWholeNumber(value.minute)) return false;
  const minutes = value.hour * 60 + value.minute;
  const { earliest, latest } = JOURNAL_TIME_BOUNDS;
  return (
    value.minute % JOURNAL_TIME_STEP_MINUTES === 0 &&
    minutes >= earliest.hour * 60 + earliest.minute &&
    minutes <= latest.hour * 60 + latest.minute
  );
}

// Reminder prefs over the defaults: a field that isn't what the app writes falls back to its default.
export function checkReminderPrefs(saved: unknown): Checked<ReminderPrefs> {
  if (!isObject(saved)) return unusable();
  let dropped = false;
  const pick = <T>(value: unknown, ok: (v: unknown) => v is T, fallback: T): T => {
    if (value === undefined) return fallback;
    if (ok(value)) return value;
    dropped = true;
    return fallback;
  };
  const isBoolean = (v: unknown): v is boolean => typeof v === 'boolean';
  const isFrequency = (v: unknown): v is JournalFrequency => JOURNAL_FREQUENCIES.includes(v as JournalFrequency);

  const savedEnabled = pick<Fields>(saved.enabled, isObject, {});
  const enabled = { ...DEFAULT_REMINDER_PREFS.enabled };
  for (const kind of REMINDER_KINDS) enabled[kind] = pick(savedEnabled[kind], isBoolean, enabled[kind]);

  const prefs: ReminderPrefs = {
    enabled,
    journalTime: pick(saved.journalTime, isJournalTime, DEFAULT_REMINDER_PREFS.journalTime),
    journalEvery: pick(saved.journalEvery, isFrequency, DEFAULT_REMINDER_PREFS.journalEvery),
  };
  const since = pick<string | undefined>(saved.journalSince, isISODay, undefined);
  if (since) prefs.journalSince = since;
  return { value: prefs, dropped };
}

// Offers answered, over none answered.
export function checkRemindersOffered(saved: unknown): Checked<RemindersOffered> {
  if (!isObject(saved)) return unusable();
  const offered = { ...NO_REMINDERS_OFFERED };
  let dropped = false;
  for (const offer of Object.keys(offered) as (keyof RemindersOffered)[]) {
    const answer = saved[offer];
    if (typeof answer === 'boolean') offered[offer] = answer;
    else if (answer !== undefined) dropped = true;
  }
  return { value: offered, dropped };
}

// One of the given values, or unusable.
export function checkOneOf<T extends string>(saved: unknown, values: readonly T[]): Checked<T> {
  return values.includes(saved as T) ? kept(saved as T) : unusable();
}
