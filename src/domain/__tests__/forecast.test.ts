import { CurrentCycle, CycleRecord, CycleSettings } from '../types';
import { getDayStatus, getMonthForecast, getPassedCycles, getStatusPhase } from '../forecast';

const fallback: CycleSettings = { averageCycleLength: 28, averagePeriodLength: 5 };

function dayOn(currentCycle: CurrentCycle, dateISO: string, todayISO: string, history: CycleRecord[] = []) {
  return getDayStatus(fallback, currentCycle, history, dateISO, todayISO);
}

describe('getDayStatus — current cycle', () => {
  const stormUnderWay: CurrentCycle = { periodStartDate: '2026-03-01' };

  it('uses the confirmed state for today and earlier', () => {
    expect(dayOn(stormUnderWay, '2026-03-02', '2026-03-03')?.status).toEqual({
      kind: 'period',
      dayOfPeriod: 2,
      overdue: false,
      referenceDay: 2,
    });
  });

  it('projects an unconfirmed storm to end after the average length', () => {
    expect(dayOn(stormUnderWay, '2026-03-05', '2026-03-03')?.status.kind).toBe('period');
    const after = dayOn(stormUnderWay, '2026-03-06', '2026-03-03')!;
    expect(after.status).toMatchObject({ kind: 'cycle', phase: 'follicular', dayWithinPhase: 1 });
    expect(after.cycleDay).toBe(6);
  });

  it('ends a storm that has run past the average length on today', () => {
    const tomorrow = dayOn(stormUnderWay, '2026-03-09', '2026-03-08')!;
    expect(tomorrow.status).toMatchObject({ kind: 'cycle', phase: 'follicular' });
  });
});

describe('getDayStatus — future cycles', () => {
  const currentCycle: CurrentCycle = { periodStartDate: '2026-03-01', periodEndDate: '2026-03-05' };

  it('starts the next cycle after the average cycle length', () => {
    const lastDay = dayOn(currentCycle, '2026-03-28', '2026-03-10')!;
    expect(lastDay.cycleStartDate).toBe('2026-03-01');
    expect(getStatusPhase(lastDay.status)).toBe('luteal');

    const next = dayOn(currentCycle, '2026-03-29', '2026-03-10')!;
    expect(next.cycleStartDate).toBe('2026-03-29');
    expect(next.cycleDay).toBe(1);
    expect(next.status).toMatchObject({ kind: 'period', dayOfPeriod: 1 });
  });

  it('keeps wrapping every cycle length', () => {
    expect(dayOn(currentCycle, '2026-04-27', '2026-03-10')).toMatchObject({ cycleStartDate: '2026-04-26', cycleDay: 2 });
  });

  it('projects the next storm no earlier than tomorrow when today is past the usual length', () => {
    // Day 29 of a 28-day cycle, still inside the variation window.
    const next = dayOn(currentCycle, '2026-03-30', '2026-03-29')!;
    expect(next).toMatchObject({ cycleStartDate: '2026-03-30', cycleDay: 1 });
  });

  it('stops projecting once today is past the usual window', () => {
    // Day 36, beyond 28 + 2.
    const later = dayOn(currentCycle, '2026-04-20', '2026-04-05')!;
    expect(later.status.kind).toBe('late');
    expect(later.cycleStartDate).toBe('2026-03-01');
  });
});

describe('getDayStatus — past cycles', () => {
  const history: CycleRecord[] = [{ periodStartDate: '2026-01-01', periodEndDate: '2026-01-04' }];
  const currentCycle: CurrentCycle = { periodStartDate: '2026-02-01' };

  it('uses the storm as it was confirmed', () => {
    expect(dayOn(currentCycle, '2026-01-04', '2026-02-02', history)?.status).toMatchObject({ kind: 'period', dayOfPeriod: 4 });
    expect(dayOn(currentCycle, '2026-01-05', '2026-02-02', history)?.status).toMatchObject({ kind: 'cycle', phase: 'follicular' });
  });

  it('uses the actual cycle length, not the average', () => {
    // 31-day cycle: day 31 is the last luteal day, not a projected storm.
    const lastDay = dayOn(currentCycle, '2026-01-31', '2026-02-02', history)!;
    expect(lastDay).toMatchObject({ cycleStartDate: '2026-01-01', cycleDay: 31 });
    expect(lastDay.status).toMatchObject({ kind: 'cycle', phase: 'luteal', daysUntilExpectedPeriod: 0 });
  });

  it('assumes an average storm length when the end was never confirmed', () => {
    const unconfirmed: CycleRecord[] = [{ periodStartDate: '2026-01-01' }];
    expect(dayOn(currentCycle, '2026-01-05', '2026-02-02', unconfirmed)?.status.kind).toBe('period');
    expect(dayOn(currentCycle, '2026-01-06', '2026-02-02', unconfirmed)?.status.kind).toBe('cycle');
  });
});

describe('getDayStatus — before the first recorded cycle', () => {
  const history: CycleRecord[] = [{ periodStartDate: '2026-01-01', periodEndDate: '2026-01-04' }];
  const currentCycle: CurrentCycle = { periodStartDate: '2026-02-01' };

  it('estimates earlier cycles backwards from the first recorded start', () => {
    const lastDay = dayOn(currentCycle, '2025-12-31', '2026-02-02', history)!;
    expect(lastDay).toMatchObject({ isEstimated: true, cycleStartDate: '2025-12-04', cycleDay: 28 });
    expect(getStatusPhase(lastDay.status)).toBe('luteal');
  });

  it('repeats every average cycle length, with an average-length storm', () => {
    const start = dayOn(currentCycle, '2025-11-06', '2026-02-02', history)!;
    expect(start).toMatchObject({ isEstimated: true, cycleStartDate: '2025-11-06', cycleDay: 1 });
    expect(dayOn(currentCycle, '2025-11-10', '2026-02-02', history)?.status.kind).toBe('period');
    expect(dayOn(currentCycle, '2025-11-11', '2026-02-02', history)?.status.kind).toBe('cycle');
  });

  it('estimates back from the current cycle when there is no history', () => {
    expect(dayOn(currentCycle, '2026-01-31', '2026-02-02')).toMatchObject({
      isEstimated: true,
      cycleStartDate: '2026-01-04',
    });
  });

  it('does not mark recorded days as estimated', () => {
    expect(dayOn(currentCycle, '2026-01-01', '2026-02-02', history)?.isEstimated).toBe(false);
    expect(dayOn(currentCycle, '2026-02-01', '2026-02-02', history)?.isEstimated).toBe(false);
  });
});

describe('getMonthForecast', () => {
  const currentCycle: CurrentCycle = { periodStartDate: '2026-03-01', periodEndDate: '2026-03-05' };
  const groups = getMonthForecast(fallback, currentCycle, [], 2026, 3, '2026-03-10');

  it('groups consecutive days by phase and cycle', () => {
    expect(groups.map((g) => [g.phase, g.cycleDayRange])).toEqual([
      ['menstrual', [1, 5]],
      ['follicular', [6, 13]],
      ['ovulation', [14, 16]],
      ['luteal', [17, 28]],
      ['menstrual', [1, 3]],
    ]);
    expect(groups.reduce((sum, g) => sum + g.days.length, 0)).toBe(31);
  });

  it('marks today and only lets today and past days open the journal', () => {
    const days = groups.flatMap((g) => g.days);
    expect(days.filter((d) => d.isToday).map((d) => d.date)).toEqual(['2026-03-10']);
    expect(days.find((d) => d.date === '2026-03-10')?.canJournal).toBe(true);
    expect(days.find((d) => d.date === '2026-03-11')?.canJournal).toBe(false);
  });

  it('attaches weather to each day', () => {
    expect(groups[0].days[0].weather).toEqual({ icon: 'cloud-lightning', label: 'Heavy storm' });
  });

  it('splits estimated cycles from recorded ones and keeps past days tappable', () => {
    const february = getMonthForecast(fallback, currentCycle, [], 2026, 2, '2026-03-10');
    expect(february.every((g) => g.isEstimated)).toBe(true);
    expect(february.flatMap((g) => g.days).every((d) => d.canJournal)).toBe(true);
    expect(groups.every((g) => !g.isEstimated)).toBe(true);
  });
});

describe('getPassedCycles', () => {
  const history: CycleRecord[] = [
    { periodStartDate: '2026-01-01', periodEndDate: '2026-01-04' },
    { periodStartDate: '2026-01-29' },
  ];
  const currentCycle: CurrentCycle = { periodStartDate: '2026-02-26' };

  it('lists storm windows newest first, with the gap to the next start', () => {
    expect(getPassedCycles(fallback, currentCycle, history).storms).toEqual([
      { startDate: '2026-01-29', endDate: '2026-02-02', lengthDays: 5, cycleLength: 28 },
      { startDate: '2026-01-01', endDate: '2026-01-04', lengthDays: 4, cycleLength: 28 },
    ]);
  });

  it('finds the sunny peak of each passed cycle', () => {
    const { sunnyPeaks } = getPassedCycles(fallback, currentCycle, history);
    expect(sunnyPeaks).toHaveLength(2);
    expect(sunnyPeaks[1]).toEqual({ startDate: '2026-01-13', endDate: '2026-01-15', lengthDays: 3, cycleLength: 28 });
  });

  it('is empty with no history', () => {
    expect(getPassedCycles(fallback, currentCycle, [])).toEqual({ storms: [], sunnyPeaks: [] });
  });
});
