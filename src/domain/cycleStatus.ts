import { CurrentCycle, CycleRecord, CycleSettings, Phase } from './types';
import { daysBetween, getTodayISO } from './dateMath';
import { EffectiveAverages, getEffectiveAverages } from './cycleStats';
import { getIllustrationIndex } from './gradient';

export type PhaseStage = 'early' | 'mid' | 'late';

interface PhaseShare {
  phase: Phase;
  share: number; // fraction of the remaining (non-menstrual) days budget; must sum to 1
  artDayCount: number; // how many reference days this phase has in the curated illustration set
  artStartDay: number; // first reference day for this phase
}

// Shares match the curated art's actual split (5/8/3/12 out of 28) minus the menstrual share,
// since menstrual length now comes from the real confirmed period, not a fixed proportion.
const PHASE_SHARES: PhaseShare[] = [
  { phase: 'follicular', share: 8 / 23, artDayCount: 8, artStartDay: 6 },
  { phase: 'ovulation', share: 3 / 23, artDayCount: 3, artStartDay: 14 },
  { phase: 'luteal', share: 12 / 23, artDayCount: 12, artStartDay: 17 },
];

const MENSTRUAL_ART_DAY_COUNT = 5;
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
export function formatCycleDay(cycleDay: number, cycleLength: number): string {
  return cycleDay <= cycleLength ? `Day ${cycleDay} of ${cycleLength}` : `Day ${cycleDay}`;
}

export function getStage(dayWithinPhase: number, phaseLengthInDays: number): PhaseStage {
  const fraction = phaseLengthInDays <= 1 ? 0 : (dayWithinPhase - 1) / (phaseLengthInDays - 1);
  return fraction < 1 / 3 ? 'early' : fraction < 2 / 3 ? 'mid' : 'late';
}

export type CycleAverages = Pick<EffectiveAverages, 'cycleLength' | 'periodLength' | 'variationWindow'>;

export function getCycleStatus(
  settings: CycleSettings,
  currentCycle: CurrentCycle,
  history: CycleRecord[],
  todayISO: string = getTodayISO()
): CycleStatus {
  const averages = getEffectiveAverages(history, currentCycle.periodStartDate, settings);
  return getStatusForCycleDay(averages, currentCycle, todayISO);
}

// Status of one date within a given cycle, with the averages passed in so callers can
// project past or future cycles using their own lengths.
export function getStatusForCycleDay(averages: CycleAverages, currentCycle: CurrentCycle, todayISO: string): CycleStatus {
  const cycleDayNumber = getCycleDayNumber(currentCycle.periodStartDate, todayISO);

  // Storm days run up to and including a logged end; a storm with a logged end isn't overdue.
  if (!currentCycle.periodEndDate || todayISO <= currentCycle.periodEndDate) {
    const dayOfPeriod = cycleDayNumber;
    const overdue = !currentCycle.periodEndDate && dayOfPeriod > averages.periodLength;
    const referenceDay = Math.min(dayOfPeriod, MENSTRUAL_ART_DAY_COUNT);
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

  const remainingBudget = Math.max(averages.cycleLength - actualPeriodLength, PHASE_SHARES.length);
  const recoveryDayNumber = Math.max(cycleDayNumber - actualPeriodLength, 1); // 1-indexed, day after period end = 1

  let cursor = 0;
  let cumulativeShare = 0;
  for (let i = 0; i < PHASE_SHARES.length; i++) {
    const { phase, share, artDayCount, artStartDay } = PHASE_SHARES[i];
    const isLast = i === PHASE_SHARES.length - 1;
    cumulativeShare += share;
    const nextCursor = isLast ? remainingBudget : Math.round(cumulativeShare * remainingBudget);
    const phaseLengthInDays = Math.max(1, nextCursor - cursor);

    if (recoveryDayNumber <= cursor + phaseLengthInDays || isLast) {
      const dayWithinPhase = recoveryDayNumber - cursor;
      const stage = getStage(dayWithinPhase, phaseLengthInDays);
      // The next storm is expected on day cycleLength + 1 (day 1 of the next cycle).
      const daysUntilExpectedPeriod = Math.max(averages.cycleLength + 1 - cycleDayNumber, 0);

      const progressWithinPhase = phaseLengthInDays <= 1 ? 0 : (dayWithinPhase - 1) / (phaseLengthInDays - 1);
      const referenceDay = artStartDay + getIllustrationIndex(progressWithinPhase, artDayCount);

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
