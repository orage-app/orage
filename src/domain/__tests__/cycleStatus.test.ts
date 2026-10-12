import { CurrentCycle, CycleSettings } from '../types';
import { getEffectiveAverages } from '../cycleStats';
import { formatCycleDay, getCycleDayNumber, getCycleStatus } from '../cycleStatus';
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

  it('flags overdue once past the average period length, capping the reference day at 5', () => {
    const status = statusOn({ periodStartDate: '2026-03-01' }, '2026-03-07');
    expect(status).toEqual({ kind: 'period', dayOfPeriod: 7, overdue: true, referenceDay: 5 });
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

  it('shrinks the remaining phases proportionally after a long period, without skipping any', () => {
    // Period ran 9 days instead of the fallback 5 — remaining budget drops from 23 to 19 days.
    const longPeriod: CurrentCycle = { periodStartDate: '2026-03-01', periodEndDate: '2026-03-09' };

    const stillFollicular = statusOn(longPeriod, '2026-03-16'); // recovery day 7, last follicular day
    expect(stillFollicular).toMatchObject({ phase: 'follicular', dayWithinPhase: 7, phaseLengthInDays: 7 });

    const nowOvulation = statusOn(longPeriod, '2026-03-17'); // recovery day 8, first ovulation day
    expect(nowOvulation).toMatchObject({ phase: 'ovulation', dayWithinPhase: 1, phaseLengthInDays: 2 });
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
