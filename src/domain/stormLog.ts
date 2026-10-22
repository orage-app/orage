import { addDays } from './dateMath';
import { clampDate, DateBounds } from './settings';
import { CurrentCycle, CycleRecord } from './types';

// Every change to the storm log (Home's Update, Your cycles, the Forecast) goes through these
// rules, so the saved cycles always stay in order: starts strictly increase, and each storm ends
// inside its own cycle. Any storm can be added, moved or deleted; the bounds below only offer
// days that keep that order, so the screens never have to refuse a pick. There's no minimum
// cycle length: short cycles are real, only contradictions are refused.

export interface CycleLog {
  currentCycle: CurrentCycle;
  history: CycleRecord[];
}

export type StormResult = { ok: true; log: CycleLog } | { ok: false; reason: string };

export function isInBounds(dateISO: string, bounds: DateBounds | null): boolean {
  return !!bounds && (!bounds.min || dateISO >= bounds.min) && dateISO <= bounds.max;
}

// Storms are addressed by their place in the log, oldest first: the history, then the current
// cycle's storm (the latest).
function stormsOf(log: CycleLog): CycleRecord[] {
  return [...log.history, log.currentCycle];
}

function logOf(storms: CycleRecord[]): CycleLog {
  return { history: storms.slice(0, -1), currentCycle: storms[storms.length - 1] };
}

// A storm with no end (not ended yet, or never logged) only takes its start day: it never
// keeps another storm from being added after it.
function lastDayOf(storm: CycleRecord): string {
  return storm.periodEndDate ?? storm.periodStartDate;
}

const earlier = (a: string, b: string) => (a < b ? a : b);

// Days a storm's start can move to: after the storm before it, before the storm after it, and
// never after today (even with a storm logged after today: the phone's date went back, E33).
export function getStartBounds(log: CycleLog, index: number, todayISO: string): DateBounds {
  const storms = stormsOf(log);
  const previous = storms[index - 1];
  const next = storms[index + 1];
  return {
    min: previous ? addDays(lastDayOf(previous), 1) : undefined,
    max: next ? earlier(addDays(next.periodStartDate, -1), todayISO) : todayISO,
  };
}

// A new storm can start on any day up to today that isn't already inside a logged storm.
export function canAddStormOn(log: CycleLog, dateISO: string, todayISO: string): boolean {
  if (dateISO > todayISO) return false;
  return stormsOf(log).every((storm) => dateISO < storm.periodStartDate || dateISO > lastDayOf(storm));
}

// The logged storm a day belongs to (its index), or null. The storm under way runs up to today;
// a past storm whose end was never logged only holds its start day.
export function findStormOn(log: CycleLog, dateISO: string, todayISO: string): number | null {
  const storms = stormsOf(log);
  const index = storms.findIndex((storm, i) => {
    const last = storm.periodEndDate ?? (i === storms.length - 1 ? todayISO : storm.periodStartDate);
    return dateISO >= storm.periodStartDate && dateISO <= last;
  });
  return index === -1 ? null : index;
}

// Days a storm starting on startISO can end on: from its start to the day before the next
// storm, or today. index is the storm being edited, null for a new one.
export function getEndBounds(log: CycleLog, index: number | null, startISO: string, todayISO: string): DateBounds {
  const next = stormsOf(log).find((storm, i) => i !== index && storm.periodStartDate > startISO);
  return { min: startISO, max: next ? earlier(addDays(next.periodStartDate, -1), todayISO) : todayISO };
}

// The storm Home's Update opens on: the latest one while it's under way or today is one of its
// days (to end, move or delete it), otherwise null for a new storm starting today.
export function getUpdateTarget(log: CycleLog, todayISO: string): number | null {
  const latest = log.currentCycle;
  return !latest.periodEndDate || latest.periodEndDate >= todayISO ? log.history.length : null;
}

// Whether a storm starting on startISO would be the latest one (only that one can be "Not ended
// yet"). index is the storm being edited, null for a new one.
export function isLatestStart(log: CycleLog, index: number | null, startISO: string): boolean {
  return stormsOf(log).every((storm, i) => i === index || storm.periodStartDate < startISO);
}

// Sorts the storms back into a log, refusing it if they contradict each other or if the storm being
// saved reaches past today. Only that one is checked against today: storms already logged after it
// (the phone's date went back) stay as they are and never block a save (TEST_FINDINGS E32).
function toLog(storms: CycleRecord[], saved: CycleRecord | null, todayISO: string): StormResult {
  const sorted = [...storms].sort((a, b) => a.periodStartDate.localeCompare(b.periodStartDate));
  const log = logOf(sorted);
  if (!isValidCycleLog(log) || (saved && lastDayOf(saved) > todayISO)) {
    return { ok: false, reason: 'Storms follow one another, each ending before the next starts, none after today.' };
  }
  return { ok: true, log };
}

// The phone's date went back one day (flying west over the date line): a storm logged to start or
// end tomorrow moves to today, so it still reads as started or ended (user, 2026-10-21; E33). Two
// days or more is a wrong clock, not travel: nothing moves. Null when nothing moves, or when moving
// would run into another storm.
export function followPhoneDay(log: CycleLog, todayISO: string): CycleLog | null {
  const tomorrow = addDays(todayISO, 1);
  const storms = stormsOf(log);
  if (storms.some((storm) => lastDayOf(storm) > tomorrow)) return null;
  if (!storms.some((storm) => storm.periodStartDate === tomorrow || storm.periodEndDate === tomorrow)) return null;
  const moved = logOf(
    storms.map((storm): CycleRecord => {
      const periodStartDate = storm.periodStartDate === tomorrow ? todayISO : storm.periodStartDate;
      const end = storm.periodEndDate === tomorrow ? todayISO : storm.periodEndDate;
      return end === undefined ? { periodStartDate } : { periodStartDate, periodEndDate: end };
    })
  );
  return isValidCycleLog(moved) ? moved : null;
}

// The storm form's rules (StormForm), for the storm at `index` (null for a new one).

// What a storm starting on startISO may show instead of an end: "Not ended yet" (notEnded) for the
// latest storm, "Not logged" (notLogged) to keep a past storm's missing end, else nothing (an end
// is needed).
export type NoEnd = 'notEnded' | 'notLogged';
export function getNoEndLabel(log: CycleLog, index: number | null, startISO: string): NoEnd | undefined {
  if (isLatestStart(log, index, startISO)) return 'notEnded';
  const editing = index === null ? undefined : stormsOf(log)[index];
  return editing && !editing.periodEndDate ? 'notLogged' : undefined;
}

// The end that fits a storm moved to start on startISO: the current one kept if still possible
// (clamped into the new bounds), none when none is allowed, else the usual storm length.
export function getFittingEnd(
  log: CycleLog,
  index: number | null,
  startISO: string,
  current: string | undefined,
  usualLength: number,
  todayISO: string
): string | undefined {
  const bounds = getEndBounds(log, index, startISO, todayISO);
  if (current !== undefined) return clampDate(current, bounds);
  return getNoEndLabel(log, index, startISO) ? undefined : clampDate(addDays(startISO, usualLength - 1), bounds);
}

// Whether some start could offer no end: a new storm, the latest one, or a past one never ended.
// A past storm with an end stays below the next storm, so never.
export function mayHaveNoEnd(log: CycleLog, index: number | null): boolean {
  if (index === null) return true;
  const storms = stormsOf(log);
  return index === storms.length - 1 || !storms[index]?.periodEndDate;
}

// Whether the form's start and end can be saved: the days the calendar offers, and no end only
// where that's allowed.
export function canSaveStorm(
  log: CycleLog,
  index: number | null,
  startISO: string,
  endISO: string | undefined,
  todayISO: string
): boolean {
  const startOk =
    index === null ? canAddStormOn(log, startISO, todayISO) : isInBounds(startISO, getStartBounds(log, index, todayISO));
  const endOk =
    endISO === undefined
      ? !!getNoEndLabel(log, index, startISO)
      : isInBounds(endISO, getEndBounds(log, index, startISO, todayISO));
  return startOk && endOk;
}

// "Add a storm", or a new storm from Home: it can go anywhere it fits, even before older ones.
export function addStorm(log: CycleLog, storm: CycleRecord, todayISO: string): StormResult {
  return toLog([...stormsOf(log), storm], storm, todayISO);
}

// New dates for an existing storm (e.g. an end for the storm under way, or no end to reopen it).
export function editStorm(log: CycleLog, index: number, storm: CycleRecord, todayISO: string): StormResult {
  const storms = stormsOf(log);
  if (!storms[index]) return { ok: false, reason: 'There is no such storm.' };
  return toLog(storms.map((existing, i) => (i === index ? storm : existing)), storm, todayISO);
}

// Its cycle joins the one before (which simply runs longer). The only storm left stays: the
// forecast needs one start, so it can only be moved.
export function deleteStorm(log: CycleLog, index: number): StormResult {
  const storms = stormsOf(log);
  if (!storms[index]) return { ok: false, reason: 'There is no such storm.' };
  if (storms.length === 1) return { ok: false, reason: 'The only storm can be moved, not deleted.' };
  return { ok: true, log: logOf(storms.filter((_, i) => i !== index)) };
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
// cycles sharing a start collapse into the latest one (keeping a logged end from any of them, the
// latest first, so a storm never reopens), and an end is dropped if it falls before its start or
// trimmed to the day before the next cycle.
export function repairCycleLog(log: CycleLog): CycleLog {
  if (isValidCycleLog(log)) return log;

  const kept: CycleRecord[] = [];
  for (const cycle of [...log.history, log.currentCycle].sort((a, b) =>
    a.periodStartDate.localeCompare(b.periodStartDate)
  )) {
    const previous = kept[kept.length - 1];
    if (previous?.periodStartDate === cycle.periodStartDate) {
      kept.pop();
      const hasEnd = (c: CycleRecord) => c.periodEndDate !== undefined && c.periodEndDate >= c.periodStartDate;
      if (!hasEnd(cycle) && hasEnd(previous)) {
        kept.push({ ...cycle, periodEndDate: previous.periodEndDate });
        continue;
      }
    }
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
