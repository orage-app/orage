import { CurrentCycle, CycleRecord, CycleSettings, Phase } from './types';
import { addDays, daysBetween, getTodayISO } from './dateMath';
import { EffectiveAverages, getEffectiveAverages } from './cycleStats';
import { getIllustrationIndex } from './illustration';
import { t } from '../i18n';

export type PhaseStage = 'early' | 'mid' | 'late';

interface SeasonArt {
  phase: Phase;
  artDayCount: number; // how many reference days this phase has in the curated illustration set
  artStartDay: number; // first reference day for this phase
}

const SEASON_ART: SeasonArt[] = [
  { phase: 'follicular', artDayCount: 8, artStartDay: 6 },
  { phase: 'ovulation', artDayCount: 3, artStartDay: 14 },
  { phase: 'luteal', artDayCount: 12, artStartDay: 17 },
];

// The seasons after the storm follow the science (docs/features/forecast.md §7.8; Bull 2019, Fehring 2006):
// the second half (autumn) stays ~12 days and summer ~3 in every cycle; the difference between
// cycles is almost all in the first half, so spring takes the rest. A 28-day cycle with a 5-day
// storm keeps 8 / 3 / 12. Below MIN_SPRING days of spring (very short cycles) all three shrink
// together, in proportion.
export const AUTUMN_DAYS = 12;
export const SUMMER_DAYS = 3;
const MIN_SPRING = 2;

// Spring, summer and autumn lengths for the days after the storm (at least one day each).
export function getSeasonLengths(daysAfterStorm: number): [number, number, number] {
  const days = Math.max(daysAfterStorm, SEASON_ART.length);
  if (days >= MIN_SPRING + SUMMER_DAYS + AUTUMN_DAYS) return [days - SUMMER_DAYS - AUTUMN_DAYS, SUMMER_DAYS, AUTUMN_DAYS];
  const total = MIN_SPRING + SUMMER_DAYS + AUTUMN_DAYS;
  const spring = Math.max(1, Math.round((days * MIN_SPRING) / total));
  const summer = Math.max(1, Math.round((days * (MIN_SPRING + SUMMER_DAYS)) / total) - spring);
  return [spring, summer, Math.max(1, days - spring - summer)];
}

// A storm's days over the sky table's storm days (src/content/skies.ts): 1-2 its peak, 3 rain,
// 4 easing, 5 a last day after easing ones (easing or clearing). Its first days keep their own
// number and the days after them ease (4), so a storm of any length runs through the story in
// order and never steps back (TEST_FINDINGS E21, E29, E35); a storm of 5 days or more ends on 5,
// a shorter one on an easing sky (4: clearing straight after rain would skip the easing). Day 5
// needs a known last day (a logged end, or a projected one for a storm still to come). A storm
// under way with no end might go on: its days past its usual length ease (§9 Q4 of the story
// tests), and its usual last day eases while it's today (the Forecast ends the storm there) but
// keeps its own sky once the storm has gone past it.
const STORM_PEAK_DAYS = 3; // days 1-3 keep their own sky day
const STORM_EASING_DAY = 4;
const STORM_LAST_DAY = 5;

// stormLength: the storm's days when its end is known; while it has none, its days so far (up to
// today) and its usual length say how long it lasts at least.
export function getStormReferenceDay(
  dayOfPeriod: number,
  stormLength: number | undefined,
  { usualLength, daysSoFar }: { usualLength: number; daysSoFar: number }
): number {
  if (stormLength === undefined) {
    const before = dayOfPeriod < usualLength || (dayOfPeriod === usualLength && daysSoFar > usualLength);
    return before && dayOfPeriod <= STORM_PEAK_DAYS ? dayOfPeriod : STORM_EASING_DAY;
  }
  if (dayOfPeriod >= stormLength) return stormLength >= STORM_LAST_DAY ? STORM_LAST_DAY : STORM_EASING_DAY;
  return dayOfPeriod <= STORM_PEAK_DAYS ? dayOfPeriod : STORM_EASING_DAY;
}

const LATE_ART_START_DAY = 29;
const LATE_ART_DAY_COUNT = 5; // days 29-33; clamps and repeats the last one indefinitely beyond that

export type CycleStatus =
  | { kind: 'period'; dayOfPeriod: number; overdue: boolean; referenceDay: number }
  | {
      kind: 'cycle';
      phase: Phase;
      dayWithinPhase: number;
      phaseLengthInDays: number;
      stage: PhaseStage;
      daysUntilExpectedPeriod: number;
      referenceDay: number;
    }
  | { kind: 'late'; daysLate: number; referenceDay: number };

// Today's day of the cycle, 1-indexed; a start after today (the phone's date went back) reads as day 1.
export function getCycleDayNumber(periodStartDate: string, todayISO: string): number {
  return Math.max(daysBetween(periodStartDate, todayISO) + 1, 1);
}

// "Day 12 of 28"; past the usual length there's no "of 28" to count towards, so just "Day 40".
// The length stays unstretched on purpose (pinned by story promise B5): a storm that ran long
// pushes the cycle behind it, and the count keeps reading against the usual length, not the
// stretched one (forecast.md §15).
export function formatCycleDay(cycleDay: number, cycleLength: number): string {
  return cycleDay <= cycleLength ? t('cycle.dayNofM', { day: cycleDay, length: cycleLength }) : t('cycle.dayN', { day: cycleDay });
}

export function getStage(dayWithinPhase: number, phaseLengthInDays: number): PhaseStage {
  const fraction = phaseLengthInDays <= 1 ? 0 : (dayWithinPhase - 1) / (phaseLengthInDays - 1);
  return fraction < 1 / 3 ? 'early' : fraction < 2 / 3 ? 'mid' : 'late';
}

export type CycleAverages = Pick<EffectiveAverages, 'cycleLength' | 'periodLength' | 'variationWindow'>;

// After a storm, the next one comes on its usual day, or later so that at least this many dry days
// follow it: summer (3) and autumn (12) at their usual lengths beside a short spring, the part of a
// cycle the research finds steady (docs/features/forecast.md §7.8, §15; TEST_FINDINGS E5, E37).
export const MIN_DRY_DAYS = MIN_SPRING + SUMMER_DAYS + AUTUMN_DAYS;

// Days the current cycle stretches so a storm that ran long still has its dry days after it, the
// same whether its end is logged or not (0 for a usual storm): MIN_DRY_DAYS, or the person's own
// usual dry stretch when that's shorter (short cycles never get pushed). Its last day is the logged
// end, or while it has none, the later of its usual last day and today.
export function getStormPush(averages: Pick<CycleAverages, 'cycleLength' | 'periodLength'>, currentCycle: CurrentCycle, todayISO: string): number {
  const start = currentCycle.periodStartDate;
  const usualEnd = addDays(start, averages.periodLength - 1);
  const lastDay = currentCycle.periodEndDate ?? (todayISO > usualEnd ? todayISO : usualEnd);
  const dryDays = Math.max(1, Math.min(MIN_DRY_DAYS, averages.cycleLength - averages.periodLength));
  return Math.max(0, daysBetween(start, lastDay) + 1 + dryDays - averages.cycleLength);
}

// The averages for the current cycle, its cycle length stretched by the storm's push.
export function withStormPush<T extends CycleAverages>(averages: T, currentCycle: CurrentCycle, todayISO: string): T {
  const push = getStormPush(averages, currentCycle, todayISO);
  return push > 0 ? { ...averages, cycleLength: averages.cycleLength + push } : averages;
}

export function getCycleStatus(
  settings: CycleSettings,
  currentCycle: CurrentCycle,
  history: CycleRecord[],
  todayISO: string = getTodayISO()
): CycleStatus {
  const averages = getEffectiveAverages(history, currentCycle.periodStartDate, settings);
  return getStatusForCycleDay(withStormPush(averages, currentCycle, todayISO), currentCycle, todayISO);
}

// Status of one date within a given cycle, with the averages passed in so callers can
// project past or future cycles using their own lengths. phoneTodayISO: the real today, when the
// date is an earlier one (a storm with no end has lasted at least until then).
export function getStatusForCycleDay(
  averages: CycleAverages,
  currentCycle: CurrentCycle,
  todayISO: string,
  phoneTodayISO: string = todayISO
): CycleStatus {
  const cycleDayNumber = getCycleDayNumber(currentCycle.periodStartDate, todayISO);

  // Storm days run up to and including a logged end; a storm with a logged end isn't overdue.
  if (!currentCycle.periodEndDate || todayISO <= currentCycle.periodEndDate) {
    const dayOfPeriod = cycleDayNumber;
    const overdue = !currentCycle.periodEndDate && dayOfPeriod > averages.periodLength;
    const stormLength = currentCycle.periodEndDate && daysBetween(currentCycle.periodStartDate, currentCycle.periodEndDate) + 1;
    // Before the storm's start (the phone's date went back) it reads as storm day 1, on its peak.
    const referenceDay =
      todayISO < currentCycle.periodStartDate
        ? 1
        : getStormReferenceDay(dayOfPeriod, stormLength || undefined, {
            usualLength: averages.periodLength,
            daysSoFar: getCycleDayNumber(currentCycle.periodStartDate, phoneTodayISO > todayISO ? phoneTodayISO : todayISO),
          });
    return { kind: 'period', dayOfPeriod, overdue, referenceDay };
  }

  const actualPeriodLength = daysBetween(currentCycle.periodStartDate, currentCycle.periodEndDate) + 1;
  // The storm is expected on day cycleLength + 1 and still on time up to variationWindow days
  // later (a cycle of latestLength); late only from the day after.
  const lateThresholdDay = averages.cycleLength + 1 + averages.variationWindow;

  if (cycleDayNumber > lateThresholdDay) {
    const daysLate = cycleDayNumber - lateThresholdDay;
    const referenceDay = LATE_ART_START_DAY + Math.min(daysLate - 1, LATE_ART_DAY_COUNT - 1);
    return { kind: 'late', daysLate, referenceDay };
  }

  const seasonLengths = getSeasonLengths(averages.cycleLength - actualPeriodLength);
  const recoveryDayNumber = Math.max(cycleDayNumber - actualPeriodLength, 1); // 1-indexed, day after period end = 1

  let cursor = 0;
  for (let i = 0; i < SEASON_ART.length; i++) {
    const { phase, artDayCount, artStartDay } = SEASON_ART[i];
    const isLast = i === SEASON_ART.length - 1;
    const phaseLengthInDays = seasonLengths[i];

    if (recoveryDayNumber <= cursor + phaseLengthInDays || isLast) {
      const dayWithinPhase = recoveryDayNumber - cursor;
      const stage = getStage(dayWithinPhase, phaseLengthInDays);
      // The next storm is expected on day cycleLength + 1 (day 1 of the next cycle).
      const daysUntilExpectedPeriod = Math.max(averages.cycleLength + 1 - cycleDayNumber, 0);

      // The phase's paintings spread over its days, however many there are.
      const progressWithinPhase = phaseLengthInDays <= 1 ? 0 : (dayWithinPhase - 1) / (phaseLengthInDays - 1);
      const referenceDay = artStartDay + getIllustrationIndex(Math.min(progressWithinPhase, 1), artDayCount);

      return {
        kind: 'cycle',
        phase,
        dayWithinPhase,
        phaseLengthInDays,
        stage,
        daysUntilExpectedPeriod,
        referenceDay,
      };
    }
    cursor += phaseLengthInDays;
  }

  throw new Error('getCycleStatus: no phase matched — this should be unreachable');
}
