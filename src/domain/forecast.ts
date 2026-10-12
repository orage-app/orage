import { CurrentCycle, CycleRecord, CycleSettings, Phase } from './types';
import { addDays, daysBetween, getTodayISO, monthBounds } from './dateMath';
import { EffectiveAverages, getCycleLengths, getEffectiveAverages } from './cycleStats';
import { estimateLateLength } from './cycleModel';
import { CycleStatus, getStatusForCycleDay } from './cycleStatus';
import type { CycleAverages } from './cycleStatus';
import type { CycleLog } from './stormLog';
import { DayWeather, getDayWeather } from './weather';

export type ForecastPhase = Phase | 'late';

export interface DayStatus {
  status: CycleStatus;
  cycleDay: number; // 1-indexed day within the cycle the date belongs to
  cycleStartDate: string;
  isEstimated: boolean; // before the first recorded cycle, projected back from the averages
}

export function getStatusPhase(status: CycleStatus): ForecastPhase {
  if (status.kind === 'period') return 'menstrual';
  if (status.kind === 'late') return 'late';
  return status.phase;
}

// Status of a date inside a cycle whose storm window [start, end] is known (actual or projected).
function statusInCycle(averages: CycleAverages, start: string, end: string, dateISO: string): DayStatus {
  return {
    status: getStatusForCycleDay(averages, { periodStartDate: start, periodEndDate: end }, dateISO),
    cycleDay: daysBetween(start, dateISO) + 1,
    cycleStartDate: start,
    isEstimated: false,
  };
}

function lastDayBefore(end: string | undefined, start: string, periodLength: number, nextStart: string): string {
  const projected = end ?? addDays(start, periodLength - 1);
  const lastPossible = addDays(nextStart, -1);
  return projected < lastPossible ? projected : lastPossible;
}

interface PastCycle {
  start: string;
  end: string;
  endLogged: boolean;
  nextStart: string;
  cycleLength: number;
}

function getPastCycles(history: CycleRecord[], currentCycle: CurrentCycle, periodLength: number): PastCycle[] {
  return history.map((record, i) => {
    const nextStart = history[i + 1]?.periodStartDate ?? currentCycle.periodStartDate;
    return {
      start: record.periodStartDate,
      end: lastDayBefore(record.periodEndDate, record.periodStartDate, periodLength, nextStart),
      endLogged: record.periodEndDate !== undefined,
      nextStart,
      cycleLength: daysBetween(record.periodStartDate, nextStart),
    };
  });
}

export interface StormWindow {
  expected: string; // the day the storm is forecast
  earliest: string; // it may come from this day…
  latest: string; // …to this one (~8 times out of 10); late after it
}

export interface NextStorm extends StormWindow {
  late: boolean; // past its range: the expected day moves forward with the days
}

// The next storm, as of today. In its range, a day gone by moves it to tomorrow; past its range
// (late), the expected day comes from the person's longer cycles (estimateLateLength) and moves
// forward each day.
export function getNextStorm(
  averages: EffectiveAverages,
  currentCycle: CurrentCycle,
  history: CycleRecord[],
  todayISO: string
): NextStorm {
  const start = currentCycle.periodStartDate;
  const tomorrow = addDays(todayISO, 1);
  if (getStatusForCycleDay(averages, currentCycle, todayISO).kind === 'late') {
    const lengths = getCycleLengths(history, start);
    const late = estimateLateLength(lengths, averages.cycleLength, averages.latestLength, daysBetween(start, todayISO));
    return { expected: addDays(start, late.length), earliest: todayISO, latest: addDays(start, late.high), late: true };
  }
  const later = (a: string, b: string) => (a > b ? a : b);
  const expected = later(addDays(start, averages.cycleLength), tomorrow);
  return {
    expected,
    earliest: later(addDays(start, averages.earliestLength), tomorrow),
    latest: later(addDays(start, averages.latestLength), expected),
    late: false,
  };
}

// The k-th storm from the next one (0: the next), one every cycle length, its range widening
// the further ahead it is (uncertainty adds up: by the square root of the cycles in between).
export function getStormWindow(next: NextStorm, averages: EffectiveAverages, k: number): StormWindow {
  if (k === 0) return next;
  const expected = addDays(next.expected, k * averages.cycleLength);
  const spread = Math.sqrt(k + 1);
  return {
    expected,
    earliest: addDays(expected, -Math.round((averages.cycleLength - averages.earliestLength) * spread)),
    latest: addDays(expected, Math.round((averages.latestLength - averages.cycleLength) * spread)),
  };
}

export function getStormWindows(next: NextStorm, averages: EffectiveAverages, count: number): StormWindow[] {
  return Array.from({ length: count }, (_, k) => getStormWindow(next, averages, k));
}

// Whether a coming day falls inside a forecast storm's range (the storm may come on it).
function isInStormRange(next: NextStorm, averages: EffectiveAverages, dateISO: string, todayISO: string): boolean {
  if (dateISO <= todayISO || dateISO < next.earliest) return false;
  const k = Math.round(daysBetween(next.expected, dateISO) / averages.cycleLength);
  return [k - 1, k, k + 1].some((i) => {
    if (i < 0) return false;
    const window = getStormWindow(next, averages, i);
    return window.earliest <= dateISO && dateISO <= window.latest;
  });
}

// getDayStatus is called once per day of a range with the same log: its averages and past cycles
// are kept for the last log seen (stores replace these objects on change, never mutate them).
let cached: {
  history: CycleRecord[];
  currentCycle: CurrentCycle;
  settings: CycleSettings;
  todayISO: string;
  averages: EffectiveAverages;
  pastCycles: PastCycle[];
  next: NextStorm;
} | null = null;
function getLogFacts(settings: CycleSettings, currentCycle: CurrentCycle, history: CycleRecord[], todayISO: string) {
  if (
    cached?.history !== history ||
    cached.currentCycle !== currentCycle ||
    cached.settings !== settings ||
    cached.todayISO !== todayISO
  ) {
    const averages = getEffectiveAverages(history, currentCycle.periodStartDate, settings);
    cached = {
      history,
      currentCycle,
      settings,
      todayISO,
      averages,
      pastCycles: getPastCycles(history, currentCycle, averages.periodLength),
      next: getNextStorm(averages, currentCycle, history, todayISO),
    };
  }
  return cached;
}

function pastCycleStatus(cycle: PastCycle, variationWindow: number, dateISO: string): DayStatus {
  const averages: CycleAverages = {
    cycleLength: cycle.cycleLength,
    periodLength: daysBetween(cycle.start, cycle.end) + 1,
    variationWindow,
  };
  return statusInCycle(averages, cycle.start, cycle.end, dateISO);
}

// Status of any date: past cycles use their real lengths, the current cycle uses what's been
// confirmed so far, and future cycles are projected every average cycle length. Before the
// first recorded cycle, cycles are estimated backwards the same way.
export function getDayStatus(
  settings: CycleSettings,
  currentCycle: CurrentCycle,
  history: CycleRecord[],
  dateISO: string,
  todayISO: string = getTodayISO()
): DayStatus {
  const { averages, pastCycles, next } = getLogFacts(settings, currentCycle, history, todayISO);
  const currentStart = currentCycle.periodStartDate;

  const firstStart = history[0]?.periodStartDate ?? currentStart;
  if (dateISO < firstStart) {
    const cyclesBack = Math.ceil(daysBetween(dateISO, firstStart) / averages.cycleLength);
    const start = addDays(firstStart, -cyclesBack * averages.cycleLength);
    const estimated = statusInCycle(averages, start, addDays(start, averages.periodLength - 1), dateISO);
    return { ...estimated, isEstimated: true };
  }

  if (dateISO < currentStart) {
    const cycle = pastCycles.find(
      (c) => c.start <= dateISO && dateISO < c.nextStart
    ) as PastCycle; // history is contiguous from firstStart up to currentStart
    return pastCycleStatus(cycle, averages.variationWindow, dateISO);
  }

  const cycleDay = daysBetween(currentStart, dateISO) + 1;

  // Today and earlier in the current cycle: exactly what has been confirmed.
  if (dateISO <= todayISO) {
    const status = getStatusForCycleDay(averages, currentCycle, dateISO);
    return { status, cycleDay, cycleStartDate: currentStart, isEstimated: false };
  }

  // Until the next storm the current cycle goes on (late days included, when it's late); from it,
  // cycles are projected every cycle length.
  const expectedEnd = addDays(currentStart, averages.periodLength - 1);
  const currentEnd = currentCycle.periodEndDate ?? (expectedEnd > todayISO ? expectedEnd : todayISO);
  const firstProjectedStart = next.expected;

  if (dateISO < firstProjectedStart) {
    return statusInCycle(averages, currentStart, currentEnd, dateISO);
  }

  const cyclesAhead = Math.floor(daysBetween(firstProjectedStart, dateISO) / averages.cycleLength);
  const start = addDays(firstProjectedStart, cyclesAhead * averages.cycleLength);
  return statusInCycle(averages, start, addDays(start, averages.periodLength - 1), dateISO);
}

export interface ForecastDay {
  date: string;
  phase: ForecastPhase;
  cycleDay: number;
  weather: DayWeather;
  isToday: boolean;
  stormPossible: boolean; // a coming day in a forecast storm's range, not one of its expected days
}

export interface PhaseGroup {
  phase: ForecastPhase;
  cycleDayRange: [number, number];
  isEstimated: boolean;
  days: ForecastDay[];
}

// One forecast day, with what grouping needs: which cycle it belongs to and whether that cycle
// is estimated. Days in lightRainDays read "Light rain" (storm days excepted).
export interface ForecastDayInfo {
  day: ForecastDay;
  cycleStartDate: string;
  isEstimated: boolean;
}

export function getForecastDayInfo(
  settings: CycleSettings,
  currentCycle: CurrentCycle,
  history: CycleRecord[],
  date: string,
  todayISO: string = getTodayISO(),
  lightRainDays: string[] = []
): ForecastDayInfo {
  const dayStatus = getDayStatus(settings, currentCycle, history, date, todayISO);
  const { averages, next } = getLogFacts(settings, currentCycle, history, todayISO);
  return {
    day: {
      date,
      phase: getStatusPhase(dayStatus.status),
      cycleDay: dayStatus.cycleDay,
      weather: getDayWeather(dayStatus.status, date, lightRainDays.includes(date)),
      isToday: date === todayISO,
      stormPossible: dayStatus.status.kind !== 'period' && isInStormRange(next, averages, date, todayISO),
    },
    cycleStartDate: dayStatus.cycleStartDate,
    isEstimated: dayStatus.isEstimated,
  };
}

// One group per run of consecutive days sharing a phase within the same cycle. Days must be
// consecutive and in order.
export function groupForecastDays(days: ForecastDayInfo[]): PhaseGroup[] {
  const groups: PhaseGroup[] = [];
  let lastCycleStart: string | null = null;

  for (const { day, cycleStartDate, isEstimated } of days) {
    const current = groups[groups.length - 1];
    if (current && current.phase === day.phase && lastCycleStart === cycleStartDate) {
      current.days.push(day);
      current.cycleDayRange[1] = day.cycleDay;
    } else {
      groups.push({
        phase: day.phase,
        cycleDayRange: [day.cycleDay, day.cycleDay],
        isEstimated,
        days: [day],
      });
    }
    lastCycleStart = cycleStartDate;
  }

  return groups;
}

// The groups from fromISO to toISO (both included). A group cut by either end only holds the
// days inside the range.
export function getForecastRange(
  settings: CycleSettings,
  currentCycle: CurrentCycle,
  history: CycleRecord[],
  fromISO: string,
  toISO: string,
  todayISO: string = getTodayISO(),
  lightRainDays: string[] = []
): PhaseGroup[] {
  const days: ForecastDayInfo[] = [];
  for (let date = fromISO; date <= toISO; date = addDays(date, 1)) {
    days.push(getForecastDayInfo(settings, currentCycle, history, date, todayISO, lightRainDays));
  }
  return groupForecastDays(days);
}

// The groups of one calendar month (month is 1-12).
export function getMonthForecast(
  settings: CycleSettings,
  currentCycle: CurrentCycle,
  history: CycleRecord[],
  year: number,
  month: number,
  todayISO: string = getTodayISO(),
  lightRainDays: string[] = []
): PhaseGroup[] {
  const { firstISO, lastISO } = monthBounds({ year, month });
  return getForecastRange(settings, currentCycle, history, firstISO, lastISO, todayISO, lightRainDays);
}

export interface PassedCycle {
  startDate: string; // storm start
  endDate: string; // storm end (confirmed, or assumed from the average length)
  endLogged: boolean; // false: the end was never logged, endDate is the estimate
  stormDays: number;
  cycleLength: number; // gap to the next cycle's start
  sunnyPeak?: string; // middle day of the estimated sunny peak (ovulation window)
}

// Every finished cycle, newest first, with its storm window and estimated sunny peak.
export function getPassedCycles(settings: CycleSettings, currentCycle: CurrentCycle, history: CycleRecord[]): PassedCycle[] {
  const averages = getEffectiveAverages(history, currentCycle.periodStartDate, settings);
  const cycles = getPastCycles(history, currentCycle, averages.periodLength);

  return cycles.map((c) => summarizePastCycle(c, averages.variationWindow)).reverse();
}

// One past cycle as listed: its storm, its length and the middle of its sunny peak. Walks each of
// its days, so a single storm's summary works out its own cycle only.
function summarizePastCycle(c: PastCycle, variationWindow: number): PassedCycle {
  const peakDays: string[] = [];
  for (let date = c.start; date < c.nextStart; date = addDays(date, 1)) {
    if (getStatusPhase(pastCycleStatus(c, variationWindow, date).status) === 'ovulation') {
      peakDays.push(date);
    }
  }
  return {
    startDate: c.start,
    endDate: c.end,
    endLogged: c.endLogged,
    stormDays: daysBetween(c.start, c.end) + 1,
    cycleLength: c.cycleLength,
    sunnyPeak: peakDays.length > 0 ? peakDays[Math.floor((peakDays.length - 1) / 2)] : undefined,
  };
}

export interface CurrentCycleSummary {
  startDate: string;
  endDate?: string; // undefined while the storm is still under way
  stormDays: number; // so far, while under way
  cycleDay: number;
}

export function getCurrentCycleSummary(currentCycle: CurrentCycle, todayISO: string): CurrentCycleSummary {
  const cycleDay = daysBetween(currentCycle.periodStartDate, todayISO) + 1;
  const end = currentCycle.periodEndDate;
  return {
    startDate: currentCycle.periodStartDate,
    endDate: end,
    stormDays: end ? daysBetween(currentCycle.periodStartDate, end) + 1 : cycleDay,
    cycleDay,
  };
}

export interface StormSummary {
  stormDays: number; // so far, while it's under way
  endDate?: string; // logged, or estimated when endLogged is false; none while under way
  ongoing: boolean; // the latest storm, not ended yet
  endLogged: boolean; // false: a past storm whose end was never logged (stormDays is estimated)
  cycleLength?: number; // a past cycle: up to the next storm
  cycleDay?: number; // the current cycle: today's day in it
  sunnyPeak?: string; // a past cycle's estimated sunny peak
}

// One storm's cycle at a glance (the storm screen's line), for the storm starting on startISO.
export function getStormSummary(
  settings: CycleSettings,
  { currentCycle, history }: CycleLog,
  startISO: string,
  todayISO: string
): StormSummary | null {
  if (currentCycle.periodStartDate === startISO) {
    const { stormDays, cycleDay, endDate } = getCurrentCycleSummary(currentCycle, todayISO);
    return { stormDays, endDate, ongoing: !endDate, endLogged: true, cycleDay };
  }
  const averages = getEffectiveAverages(history, currentCycle.periodStartDate, settings);
  const past = getPastCycles(history, currentCycle, averages.periodLength).find((c) => c.start === startISO);
  if (!past) return null;
  const cycle = summarizePastCycle(past, averages.variationWindow);
  const { stormDays, endDate, endLogged, cycleLength, sunnyPeak } = cycle;
  return { stormDays, endDate, ongoing: false, endLogged, cycleLength, sunnyPeak };
}
