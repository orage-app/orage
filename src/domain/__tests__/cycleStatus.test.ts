import { CurrentCycle, CycleSettings } from '../types';
import { getEffectiveAverages } from '../cycleStats';
import { formatCycleDay, getCycleDayNumber, getCycleStatus, getSeasonLengths, getStatusForCycleDay, getStormReferenceDay } from '../cycleStatus';
import { addDays } from '../dateMath';

const fallback: CycleSettings = { averageCycleLength: 28, averagePeriodLength: 5 };

function statusOn(currentCycle: CurrentCycle, todayISO: string) {
  return getCycleStatus(fallback, currentCycle, [], todayISO);
}

describe('getCycleStatus — period (still bleeding)', () => {
  it('is not overdue while within the average period length', () => {
    const status = statusOn({ periodStartDate: '2026-03-01' }, '2026-03-03');
    expect(status).toEqual({ kind: 'period', dayOfPeriod: 3, overdue: false, referenceDay: 3 });
  });

  it('flags overdue once past the average period length, on an easing sky (no end yet: it might go on)', () => {
    const status = statusOn({ periodStartDate: '2026-03-01' }, '2026-03-07');
    expect(status).toEqual({ kind: 'period', dayOfPeriod: 7, overdue: true, referenceDay: 4 });
  });

  it('a storm’s logged last day is sky day 5, or 4 (easing) for a storm under 5 days', () => {
    const status = statusOn({ periodStartDate: '2026-03-01', periodEndDate: '2026-03-06' }, '2026-03-06');
    expect(status).toEqual({ kind: 'period', dayOfPeriod: 6, overdue: false, referenceDay: 5 });
    const short = statusOn({ periodStartDate: '2026-03-01', periodEndDate: '2026-03-03' }, '2026-03-03');
    expect(short).toEqual({ kind: 'period', dayOfPeriod: 3, overdue: false, referenceDay: 4 });
  });

  it('before a one-day storm’s start (the phone’s date went back), storm day 1 on its peak', () => {
    const status = statusOn({ periodStartDate: '2026-03-10', periodEndDate: '2026-03-10' }, '2026-03-08');
    expect(status).toEqual({ kind: 'period', dayOfPeriod: 1, overdue: false, referenceDay: 1 });
  });
});

// TEST_FINDINGS E21, E29, E35: a storm's days spread over the sky days 1-5 by its length.
describe('getStormReferenceDay', () => {
  const daysOf = (length: number) => Array.from({ length }, (_, i) => getStormReferenceDay(i + 1, length, { usualLength: 5, daysSoFar: length }));

  it('keeps the first days and eases after them; a storm of 5 days or more ends on day 5', () => {
    expect(daysOf(1)).toEqual([4]);
    expect(daysOf(2)).toEqual([1, 4]);
    expect(daysOf(3)).toEqual([1, 2, 4]);
    expect(daysOf(4)).toEqual([1, 2, 3, 4]);
    expect(daysOf(5)).toEqual([1, 2, 3, 4, 5]);
    expect(daysOf(7)).toEqual([1, 2, 3, 4, 4, 4, 5]);
    expect(daysOf(10)).toEqual([1, 2, 3, 4, 4, 4, 4, 4, 4, 5]);
  });

  it('never steps back, ends easing, and only a last day after an easing one is 5, whatever the length', () => {
    for (let length = 1; length <= 15; length++) {
      const days = daysOf(length);
      for (let i = 1; i < days.length; i++) expect(days[i]).toBeGreaterThanOrEqual(days[i - 1]);
      expect(days.at(-1)).toBeGreaterThanOrEqual(4);
      days.forEach((d, i) => d === 5 && expect([i, days[i - 1]]).toEqual([length - 1, 4]));
    }
  });

  it('a storm with no end yet: today eases from its usual last day, past its usual length too, never day 5', () => {
    // Each morning of a storm with no end: today's sky day.
    const todays = (usual: number) =>
      Array.from({ length: 7 }, (_, i) => getStormReferenceDay(i + 1, undefined, { usualLength: usual, daysSoFar: i + 1 }));
    expect(todays(5)).toEqual([1, 2, 3, 4, 4, 4, 4]);
    expect(todays(3)).toEqual([1, 2, 4, 4, 4, 4, 4]);
    expect(todays(1)).toEqual([4, 4, 4, 4, 4, 4, 4]);
    // Day 7 of a storm with no end: its usual last day, gone past, keeps its own sky; the days
    // after it ease (§9 Q4).
    const pastDays = (usual: number) =>
      Array.from({ length: 7 }, (_, i) => getStormReferenceDay(i + 1, undefined, { usualLength: usual, daysSoFar: 7 }));
    expect(pastDays(1)).toEqual([1, 4, 4, 4, 4, 4, 4]);
    expect(pastDays(2)).toEqual([1, 2, 4, 4, 4, 4, 4]);
    expect(pastDays(5)).toEqual([1, 2, 3, 4, 4, 4, 4]);
  });
});

describe('getCycleStatus — cycle (period confirmed stopped)', () => {
  const currentCycle: CurrentCycle = { periodStartDate: '2026-03-01', periodEndDate: '2026-03-05' };

  it('places the first recovery day in early follicular', () => {
    const status = statusOn(currentCycle, '2026-03-06');
    expect(status).toEqual({
      kind: 'cycle',
      phase: 'follicular',
      dayWithinPhase: 1,
      phaseLengthInDays: 8,
      stage: 'early',
      daysUntilExpectedPeriod: 23,
      referenceDay: 6,
    });
  });

  it('places a mid-follicular day correctly', () => {
    const status = statusOn(currentCycle, '2026-03-09');
    expect(status).toEqual({
      kind: 'cycle',
      phase: 'follicular',
      dayWithinPhase: 4,
      phaseLengthInDays: 8,
      stage: 'mid',
      daysUntilExpectedPeriod: 20,
      referenceDay: 9,
    });
  });

  it('transitions into ovulation once follicular days are exhausted', () => {
    const status = statusOn(currentCycle, '2026-03-15');
    expect(status).toEqual({
      kind: 'cycle',
      phase: 'ovulation',
      dayWithinPhase: 2,
      phaseLengthInDays: 3,
      stage: 'mid',
      daysUntilExpectedPeriod: 14,
      referenceDay: 15,
    });
  });

  it('reaches late luteal on the last day of a normal-length cycle', () => {
    const status = statusOn(currentCycle, '2026-03-28');
    expect(status).toEqual({
      kind: 'cycle',
      phase: 'luteal',
      dayWithinPhase: 12,
      phaseLengthInDays: 12,
      stage: 'late',
      daysUntilExpectedPeriod: 1, // the storm is expected tomorrow, on day 29
      referenceDay: 28,
    });
  });

  it('takes a longer storm out of spring, keeping summer and autumn', () => {
    // The storm ran 9 days instead of 5: 19 days after it, so spring has 4 (19 - 3 - 12).
    const longPeriod: CurrentCycle = { periodStartDate: '2026-03-01', periodEndDate: '2026-03-09' };

    const stillFollicular = statusOn(longPeriod, '2026-03-13'); // day 4 after the storm, last spring day
    expect(stillFollicular).toMatchObject({ phase: 'follicular', dayWithinPhase: 4, phaseLengthInDays: 4 });

    const nowOvulation = statusOn(longPeriod, '2026-03-14');
    expect(nowOvulation).toMatchObject({ phase: 'ovulation', dayWithinPhase: 1, phaseLengthInDays: 3 });
    expect(statusOn(longPeriod, '2026-03-17')).toMatchObject({ phase: 'luteal', dayWithinPhase: 1, phaseLengthInDays: 12 });
  });
});

describe('getCycleStatus — late', () => {
  const currentCycle: CurrentCycle = { periodStartDate: '2026-01-01', periodEndDate: '2026-01-05' };
  // A cycle of latestLength days is still on time: its storm comes latestLength days after the start.
  const { latestLength } = getEffectiveAverages([], currentCycle.periodStartDate, fallback);
  const onTimeUntil = addDays(currentCycle.periodStartDate, latestLength);

  it('waits until the end of the forecast range', () => {
    expect(latestLength).toBeGreaterThan(30); // a range, not the old ±2 days
    expect(statusOn(currentCycle, onTimeUntil).kind).toBe('cycle');
  });

  it('starts climbing the day after the range', () => {
    expect(statusOn(currentCycle, addDays(onTimeUntil, 1))).toEqual({ kind: 'late', daysLate: 1, referenceDay: 29 });
  });

  it('clamps the reference day at 33 no matter how late it gets', () => {
    expect(statusOn(currentCycle, addDays(onTimeUntil, 10))).toEqual({ kind: 'late', daysLate: 10, referenceDay: 33 });
  });
});

describe('getCycleStatus — a start after today (the phone date went back)', () => {
  it('reads a storm under way that starts tomorrow as storm day 1', () => {
    const status = statusOn({ periodStartDate: '2026-03-02' }, '2026-03-01');
    expect(status).toEqual({ kind: 'period', dayOfPeriod: 1, overdue: false, referenceDay: 1 });
  });

  it('reads an ended storm that starts tomorrow as its first day, with a valid sky', () => {
    const status = statusOn({ periodStartDate: '2026-03-02', periodEndDate: '2026-03-06' }, '2026-03-01');
    expect(status.referenceDay).toBeGreaterThanOrEqual(1);
    if (status.kind === 'cycle') expect(status.dayWithinPhase).toBeGreaterThanOrEqual(1);
  });
});

describe('getCycleStatus — a storm with a logged end', () => {
  const currentCycle: CurrentCycle = { periodStartDate: '2026-10-06', periodEndDate: '2026-10-10' };

  it('still reads its last day as a storm day, like the Forecast', () => {
    expect(statusOn(currentCycle, '2026-10-10')).toEqual({
      kind: 'period',
      dayOfPeriod: 5,
      overdue: false,
      referenceDay: 5,
    });
  });

  it('turns to spring the day after the end', () => {
    expect(statusOn(currentCycle, '2026-10-11')).toMatchObject({ kind: 'cycle', phase: 'follicular', dayWithinPhase: 1 });
  });

  it('is never overdue once ended, however long it was', () => {
    const long: CurrentCycle = { periodStartDate: '2026-10-01', periodEndDate: '2026-10-09' };
    expect(statusOn(long, '2026-10-09')).toMatchObject({ kind: 'period', dayOfPeriod: 9, overdue: false });
  });
});

describe('getCycleDayNumber / formatCycleDay', () => {
  it('counts from day 1, and never below it', () => {
    expect(getCycleDayNumber('2026-03-01', '2026-03-01')).toBe(1);
    expect(getCycleDayNumber('2026-03-01', '2026-03-12')).toBe(12);
    expect(getCycleDayNumber('2026-03-02', '2026-03-01')).toBe(1);
  });

  it('says "of" the usual length only up to it', () => {
    expect(formatCycleDay(12, 28)).toBe('Day 12 of 28');
    expect(formatCycleDay(28, 28)).toBe('Day 28 of 28');
    expect(formatCycleDay(40, 28)).toBe('Day 40');
  });
});

describe('getSeasonLengths — spring takes the difference', () => {
  // [spring, summer, autumn] for a 5-day storm in cycles of each length.
  it.each([
    [21, [2, 3, 11]], // under 2 days of spring, all three shrink together
    [24, [4, 3, 12]],
    [28, [8, 3, 12]],
    [35, [15, 3, 12]],
    [60, [40, 3, 12]],
    [120, [100, 3, 12]],
  ])('a %i-day cycle', (cycleLength, lengths) => {
    expect(getSeasonLengths(cycleLength - 5)).toEqual(lengths);
  });

  it('keeps every season at least a day, even in a very short cycle', () => {
    for (let days = 0; days <= 20; days++) {
      const lengths = getSeasonLengths(days);
      expect(lengths.every((l) => l >= 1)).toBe(true);
      expect(lengths.reduce((a, b) => a + b)).toBe(Math.max(days, 3));
    }
  });

  it('keeps a 28-day cycle exactly as before (5 / 8 / 3 / 12)', () => {
    const averages = { cycleLength: 28, periodLength: 5, variationWindow: 2 };
    const cycle: CurrentCycle = { periodStartDate: '2026-03-01', periodEndDate: '2026-03-05' };
    const phaseOn = (day: number) => {
      const status = getStatusForCycleDay(averages, cycle, addDays('2026-03-01', day - 1));
      return status.kind === 'cycle' ? status.phase : status.kind;
    };
    expect([5, 6, 13, 14, 16, 17, 28].map(phaseOn)).toEqual([
      'period', 'follicular', 'follicular', 'ovulation', 'ovulation', 'luteal', 'luteal',
    ]);
  });

  it('spreads spring\'s paintings over a long spring', () => {
    const averages = { cycleLength: 120, periodLength: 5, variationWindow: 10 };
    const cycle: CurrentCycle = { periodStartDate: '2026-01-01', periodEndDate: '2026-01-05' };
    const refs = new Set<number>();
    for (let day = 6; day <= 105; day++) {
      const status = getStatusForCycleDay(averages, cycle, addDays('2026-01-01', day - 1));
      if (status.kind === 'cycle' && status.phase === 'follicular') refs.add(status.referenceDay);
    }
    expect([...refs].sort((a, b) => a - b)).toEqual([6, 7, 8, 9, 10, 11, 12, 13]);
  });
});
