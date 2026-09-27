import { addDays, daysBetween } from './dateMath';
import { DateBounds } from './settings';
import { CurrentCycle, CycleRecord } from './types';

// Every change to the storm log (Home's "Update" sheet) goes through these rules, so the saved
// cycles always stay in order: starts strictly increase, and each storm ends inside its own cycle.
// There's no minimum cycle length: short cycles are real, only contradictions are refused.

export interface CycleLog {
  currentCycle: CurrentCycle;
  history: CycleRecord[];
}

export type StormResult = { ok: true; log: CycleLog } | { ok: false; reason: string };

// A new storm this soon after the last one ended may be the same storm, so the sheet asks
// "It wasn't over" or "New cycle". It only triggers the question, never blocks a new cycle.
export const SOON_AFTER_STORM_DAYS = 10;

// How far back the Update sheet's row of days goes; older days need the date picker.
export const RECENT_DAY_COUNT = 7;

// Days "It stopped" can be set to: from the storm's start to today. Null once it's stopped.
export function getStormEndBounds(currentCycle: CurrentCycle, todayISO: string): DateBounds | null {
  if (currentCycle.periodEndDate || currentCycle.periodStartDate > todayISO) return null;
  return { min: currentCycle.periodStartDate, max: todayISO };
}

// Days a new storm can start on: after the last one ended, up to today. Null while a storm is
// under way (it has to stop first) or when it ended today (nothing fits between).
export function getNewStormBounds(currentCycle: CurrentCycle, todayISO: string): DateBounds | null {
  const end = currentCycle.periodEndDate;
  if (!end) return null;
  const min = addDays(end, 1);
  return min > todayISO ? null : { min, max: todayISO };
}

export function isInBounds(dateISO: string, bounds: DateBounds | null): boolean {
  return !!bounds && (!bounds.min || dateISO >= bounds.min) && dateISO <= bounds.max;
}

// Newest first, as many as fit in RECENT_DAY_COUNT.
export function getRecentDays(bounds: DateBounds, count: number = RECENT_DAY_COUNT): string[] {
  const days: string[] = [];
  for (let day = bounds.max; days.length < count && (!bounds.min || day >= bounds.min); day = addDays(day, -1)) {
    days.push(day);
  }
  return days;
}

export function isSoonAfterStorm(currentCycle: CurrentCycle, startISO: string): boolean {
  const end = currentCycle.periodEndDate;
  return !!end && daysBetween(end, startISO) < SOON_AFTER_STORM_DAYS;
}

export function endStorm(log: CycleLog, dateISO: string, todayISO: string): StormResult {
  if (!isInBounds(dateISO, getStormEndBounds(log.currentCycle, todayISO))) {
    return { ok: false, reason: 'A storm ends once, between the day it started and today.' };
  }
  return { ok: true, log: { ...log, currentCycle: { ...log.currentCycle, periodEndDate: dateISO } } };
}

export function startStorm(log: CycleLog, dateISO: string, todayISO: string): StormResult {
  if (!isInBounds(dateISO, getNewStormBounds(log.currentCycle, todayISO))) {
    return { ok: false, reason: 'A new storm starts after the last one ended, and not after today.' };
  }
  return {
    ok: true,
    log: { history: [...log.history, log.currentCycle], currentCycle: { periodStartDate: dateISO } },
  };
}

// "It wasn't over": the last "It stopped" was too early, so the storm is under way again.
export function reopenStorm(log: CycleLog): StormResult {
  if (!log.currentCycle.periodEndDate) return { ok: false, reason: 'The storm is still under way.' };
  const { periodStartDate } = log.currentCycle;
  return { ok: true, log: { ...log, currentCycle: { periodStartDate } } };
}

// The rules above, checked on a whole log (tests, and deciding whether saved data needs repair).
export function isValidCycleLog({ currentCycle, history }: CycleLog): boolean {
  const cycles = [...history, currentCycle];
  return cycles.every((cycle, i) => {
    const nextStart = cycles[i + 1]?.periodStartDate;
    if (nextStart !== undefined && nextStart <= cycle.periodStartDate) return false;
    const end = cycle.periodEndDate;
    if (end === undefined) return true;
    return end >= cycle.periodStartDate && (nextStart === undefined || end < nextStart);
  });
}

// Cleans a log saved before these rules existed (e.g. several cycles starting on the same day):
// cycles sharing a start collapse into the latest one, and an end is dropped if it falls before
// its start or trimmed to the day before the next cycle.
export function repairCycleLog(log: CycleLog): CycleLog {
  if (isValidCycleLog(log)) return log;

  const kept: CycleRecord[] = [];
  for (const cycle of [...log.history, log.currentCycle].sort((a, b) =>
    a.periodStartDate.localeCompare(b.periodStartDate)
  )) {
    if (kept.length > 0 && kept[kept.length - 1].periodStartDate === cycle.periodStartDate) kept.pop();
    kept.push(cycle);
  }

  const fixed = kept.map((cycle, i): CycleRecord => {
    const nextStart = kept[i + 1]?.periodStartDate;
    const { periodStartDate } = cycle;
    let end = cycle.periodEndDate;
    if (end !== undefined && end < periodStartDate) end = undefined;
    if (end !== undefined && nextStart !== undefined && end >= nextStart) end = addDays(nextStart, -1);
    return end === undefined ? { periodStartDate } : { periodStartDate, periodEndDate: end };
  });

  return { history: fixed.slice(0, -1), currentCycle: fixed[fixed.length - 1] };
}
