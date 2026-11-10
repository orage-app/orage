import { CurrentCycle, CycleRecord, CycleSettings } from '../types';
import { getCycleStatus } from '../cycleStatus';
import { getEffectiveAverages } from '../cycleStats';
import { addDays } from '../dateMath';
import {
  getCurrentCycleSummary,
  getDayStatus,
  getForecastDayInfo,
  getForecastRange,
  getMonthForecast,
  getNextStorm,
  groupForecastDays,
  getPassedCycles,
  getStatusPhase,
  getStormSummary,
} from '../forecast';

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

  // TEST_FINDINGS E5, E37 (docs/features/forecast.md §15): day 43 with no end logged, Home's strip
  // read "Storm passing → Downpour → Heavy rain", a new storm the day after.
  it('follows a storm long past its usual length with 17 dry days, never a storm', () => {
    const today = '2026-04-12'; // day 43
    expect(dayOn(stormUnderWay, today, today)?.status).toMatchObject({ kind: 'period', overdue: true });
    // 17 dry days after today: summer and autumn in their usual lengths beside a short spring, 2 / 3 / 12.
    const phases = Array.from({ length: 17 }, (_, i) => getStatusPhase(dayOn(stormUnderWay, addDays(today, i + 1), today)!.status));
    expect(phases).toEqual([...Array(2).fill('follicular'), ...Array(3).fill('ovulation'), ...Array(12).fill('luteal')]);
    expect(dayOn(stormUnderWay, '2026-04-30', today)).toMatchObject({ cycleStartDate: '2026-04-30', cycleDay: 1, status: { kind: 'period' } });
  });

  it('keeps the same dry days once that long storm’s end is logged (the push stays)', () => {
    const today = '2026-04-13';
    const ended = { ...stormUnderWay, periodEndDate: '2026-04-12' };
    expect(dayOn(ended, today, today)?.status).toMatchObject({ kind: 'cycle', phase: 'follicular', dayWithinPhase: 1 });
    expect(dayOn(ended, '2026-04-30', today)).toMatchObject({ cycleStartDate: '2026-04-30', cycleDay: 1, status: { kind: 'period' } });
  });

  it('never pushes short cycles: their own usual dry stretch is the minimum', () => {
    const short = getEffectiveAverages([], '2026-03-01', { averageCycleLength: 21, averagePeriodLength: 7 });
    const usual = { periodStartDate: '2026-03-01', periodEndDate: '2026-03-07' }; // 14 dry days, its usual
    expect(getNextStorm(short, usual, [], '2026-03-10').expected).toBe('2026-03-22');
    const longer = { periodStartDate: '2026-03-01', periodEndDate: '2026-03-10' }; // 3 days longer: 14 dry days still
    expect(getNextStorm(short, longer, [], '2026-03-12').expected).toBe('2026-03-25');
  });

  it('moves nothing for a storm a little longer than usual', () => {
    const today = '2026-03-12';
    const ended = { ...stormUnderWay, periodEndDate: '2026-03-08' }; // 8 days for a usual 5: 20 dry days left
    expect(dayOn(ended, '2026-03-29', today)).toMatchObject({ cycleStartDate: '2026-03-29', cycleDay: 1 });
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

  it('when late, moves the next storm forward and projects cycles from it', () => {
    // Range up to a 34-day cycle: late from day 36. On day 41 (Apr 10), with no longer cycle
    // logged, the storm is pushed a few days past today: Apr 13.
    expect(dayOn(currentCycle, '2026-04-12', '2026-04-10')).toMatchObject({ cycleStartDate: '2026-03-01', status: { kind: 'late' } });
    const next = dayOn(currentCycle, '2026-04-13', '2026-04-10')!;
    expect(next).toMatchObject({ cycleStartDate: '2026-04-13', cycleDay: 1, status: { kind: 'period' } });
    expect(dayOn(currentCycle, '2026-05-12', '2026-04-10')).toMatchObject({ cycleStartDate: '2026-05-11' });
  });

  it('moves the late storm forward as the days pass', () => {
    expect(dayOn(currentCycle, '2026-04-13', '2026-04-12')?.status.kind).toBe('late');
    expect(dayOn(currentCycle, '2026-04-15', '2026-04-12')).toMatchObject({ cycleStartDate: '2026-04-15', cycleDay: 1 });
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
    expect(lastDay.status).toMatchObject({ kind: 'cycle', phase: 'luteal', daysUntilExpectedPeriod: 1 }); // next storm on Feb 1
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
    // One 31-day cycle against an answer of 28: the forecast reads 29 days.
    expect(lastDay).toMatchObject({ isEstimated: true, cycleStartDate: '2025-12-03', cycleDay: 29 });
    expect(getStatusPhase(lastDay.status)).toBe('luteal');
  });

  it('repeats every average cycle length, with an average-length storm', () => {
    const start = dayOn(currentCycle, '2025-11-04', '2026-02-02', history)!;
    expect(start).toMatchObject({ isEstimated: true, cycleStartDate: '2025-11-04', cycleDay: 1 });
    expect(dayOn(currentCycle, '2025-11-08', '2026-02-02', history)?.status.kind).toBe('period');
    expect(dayOn(currentCycle, '2025-11-09', '2026-02-02', history)?.status.kind).toBe('cycle');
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

describe('getForecastRange', () => {
  const currentCycle: CurrentCycle = { periodStartDate: '2026-03-01', periodEndDate: '2026-03-05' };

  it('covers every day from start to end, both included', () => {
    const groups = getForecastRange(fallback, currentCycle, [], '2026-03-10', '2026-04-20', '2026-03-10');
    const dates = groups.flatMap((g) => g.days.map((d) => d.date));
    expect(dates).toHaveLength(42);
    expect(dates[0]).toBe('2026-03-10');
    expect(dates[dates.length - 1]).toBe('2026-04-20');
  });

  it('keeps a phase running across a month end in one group', () => {
    const groups = getForecastRange(fallback, currentCycle, [], '2026-03-17', '2026-04-05', '2026-03-10');
    expect(groups.map((g) => [g.phase, g.cycleDayRange])).toEqual([
      ['luteal', [17, 28]],
      ['menstrual', [1, 5]],
      ['follicular', [6, 8]],
    ]);
  });

  it('starts a group cut by the range at the cycle day it starts on', () => {
    const groups = getForecastRange(fallback, currentCycle, [], '2026-03-08', '2026-03-09', '2026-03-10');
    expect(groups).toHaveLength(1);
    expect(groups[0].cycleDayRange).toEqual([8, 9]);
    expect(groups[0].days.map((d) => d.cycleDay)).toEqual([8, 9]);
  });

  it('matches the month view for the same days', () => {
    const range = getForecastRange(fallback, currentCycle, [], '2026-03-01', '2026-03-31', '2026-03-10');
    expect(range).toEqual(getMonthForecast(fallback, currentCycle, [], 2026, 3, '2026-03-10'));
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

  it('marks today', () => {
    const days = groups.flatMap((g) => g.days);
    expect(days.filter((d) => d.isToday).map((d) => d.date)).toEqual(['2026-03-10']);
  });

  it('attaches weather to each day', () => {
    expect(groups[0].days[0].weather).toEqual({ icon: 'cloud-lightning', label: 'Storm' });
  });

  it('splits estimated cycles from recorded ones', () => {
    const february = getMonthForecast(fallback, currentCycle, [], 2026, 2, '2026-03-10');
    expect(february.every((g) => g.isEstimated)).toBe(true);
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
    expect(getPassedCycles(fallback, currentCycle, history)).toMatchObject([
      { startDate: '2026-01-29', endDate: '2026-02-02', stormDays: 5, cycleLength: 28 },
      { startDate: '2026-01-01', endDate: '2026-01-04', stormDays: 4, cycleLength: 28 },
    ]);
  });

  it('puts the sunny peak on the middle day of the ovulation window', () => {
    // Jan 1 cycle (4-day storm, 28 days): spring Jan 5–13, summer Jan 14–16.
    expect(getPassedCycles(fallback, currentCycle, history)[1].sunnyPeak).toBe('2026-01-15');
  });

  it('is empty with no history', () => {
    expect(getPassedCycles(fallback, currentCycle, [])).toEqual([]);
  });
});

describe('getCurrentCycleSummary', () => {
  it('counts storm days so far while the storm is under way', () => {
    expect(getCurrentCycleSummary({ periodStartDate: '2026-03-01' }, '2026-03-03')).toEqual({
      startDate: '2026-03-01',
      endDate: undefined,
      stormDays: 3,
      cycleDay: 3,
    });
  });


  // Pain test MIN-1 (an E33 leftover): a start after today (a wrong clock under a storm logged
  // ahead) reads as day 1, like every other day count.
  it('never counts below day 1 when the start is after today', () => {
    expect(getCurrentCycleSummary({ periodStartDate: '2026-03-05' }, '2026-03-03').cycleDay).toBe(1);
  });
  it('uses the confirmed storm length once it stopped', () => {
    expect(getCurrentCycleSummary({ periodStartDate: '2026-03-01', periodEndDate: '2026-03-05' }, '2026-03-10')).toEqual({
      startDate: '2026-03-01',
      endDate: '2026-03-05',
      stormDays: 5,
      cycleDay: 10,
    });
  });
});

describe('groupForecastDays', () => {
  it('groups days worked out one by one the same way as the whole range', () => {
    const history: CycleRecord[] = [{ periodStartDate: '2026-01-04', periodEndDate: '2026-01-08' }];
    const currentCycle: CurrentCycle = { periodStartDate: '2026-02-02', periodEndDate: '2026-02-06' };
    const today = '2026-02-20';
    const days = [];
    for (let i = 0; i < 120; i++) {
      const date = new Date(Date.UTC(2026, 0, 1 + i)).toISOString().slice(0, 10);
      days.push(getForecastDayInfo(fallback, currentCycle, history, date, today, ['2026-02-15']));
    }
    expect(groupForecastDays(days)).toEqual(
      getForecastRange(fallback, currentCycle, history, '2026-01-01', '2026-04-30', today, ['2026-02-15'])
    );
  });
});

describe('getStormSummary', () => {
  const log = {
    history: [{ periodStartDate: '2026-08-01', periodEndDate: '2026-08-05' }, { periodStartDate: '2026-08-29' }],
    currentCycle: { periodStartDate: '2026-09-26' },
  };

  it('gives a past storm its length, its cycle and its sunny peak', () => {
    const summary = getStormSummary(fallback, log, '2026-08-01', '2026-10-04');
    expect(summary).toMatchObject({ stormDays: 5, endDate: '2026-08-05', ongoing: false, endLogged: true, cycleLength: 28 });
    expect(summary?.sunnyPeak).toBeDefined();
  });

  it('marks a past storm whose end was never logged', () => {
    expect(getStormSummary(fallback, log, '2026-08-29', '2026-10-04')).toMatchObject({ endDate: '2026-09-02', endLogged: false, cycleLength: 28 });
  });

  it('counts the storm under way so far, and the day of the cycle', () => {
    expect(getStormSummary(fallback, log, '2026-09-26', '2026-10-04')).toEqual({
      stormDays: 9,
      endDate: undefined,
      ongoing: true,
      endLogged: true,
      cycleDay: 9,
    });
  });

  it('is null for a start that is not in the log', () => {
    expect(getStormSummary(fallback, log, '2026-09-01', '2026-10-04')).toBeNull();
  });

  it('matches the passed cycles list for every past storm', () => {
    for (const cycle of getPassedCycles(fallback, log.currentCycle, log.history)) {
      const { startDate: _start, ...facts } = cycle;
      expect(getStormSummary(fallback, log, cycle.startDate, '2026-10-04')).toEqual({ ...facts, ongoing: false });
    }
  });
});

describe('Home and the Forecast agree on today', () => {
  it('on every day of a cycle whose storm has ended, its last day included', () => {
    const currentCycle: CurrentCycle = { periodStartDate: '2026-10-06', periodEndDate: '2026-10-10' };
    for (let i = 4; i < 40; i++) {
      const today = addDays('2026-10-06', i);
      expect(dayOn(currentCycle, today, today).status).toEqual(getCycleStatus(fallback, currentCycle, [], today));
    }
  });
});

describe('getNextStorm', () => {
  const currentCycle: CurrentCycle = { periodStartDate: '2026-03-01', periodEndDate: '2026-03-05' };
  const averages = getEffectiveAverages([], currentCycle.periodStartDate, fallback); // 28, range 23–34
  const next = (todayISO: string) => getNextStorm(averages, currentCycle, [], todayISO);

  it('gives the expected day and its range', () => {
    expect(next('2026-03-10')).toEqual({
      expected: '2026-03-29',
      earliest: addDays('2026-03-01', averages.earliestLength),
      latest: addDays('2026-03-01', averages.latestLength),
      late: false,
      due: false,
    });
  });

  it('inside its range, a day gone by moves it to tomorrow, and it is due', () => {
    expect(next('2026-03-28').due).toBe(false);
    expect(next('2026-03-29')).toMatchObject({ expected: '2026-03-30', late: false, due: true }); // its expected day
    expect(next('2026-03-31')).toMatchObject({ expected: '2026-04-01', earliest: '2026-04-01', late: false, due: true });
  });

  it('is late the day after its range, and keeps moving forward', () => {
    const lastOnTime = addDays('2026-03-01', averages.latestLength);
    expect(next(lastOnTime).late).toBe(false);
    const first = next(addDays(lastOnTime, 1));
    const later = next(addDays(lastOnTime, 5));
    expect(first.late).toBe(true);
    expect(first.earliest).toBe(addDays(lastOnTime, 1));
    expect(later.expected > first.expected).toBe(true);
    expect(later.expected > addDays(lastOnTime, 5)).toBe(true);
  });

  it('waits on a storm still under way: the next one is a cycle after its start', () => {
    expect(getNextStorm(averages, { periodStartDate: '2026-03-01' }, [], '2026-03-03').expected).toBe('2026-03-29');
    expect(getNextStorm(averages, { periodStartDate: '2026-03-01' }, [], '2026-03-05').expected).toBe('2026-03-29'); // its last usual day
  });

  it('after a storm that ran long, 17 dry days first, whether its end is logged or not (§15)', () => {
    // Day 43 with no end: 43 + 17 = 60 days from its start, so everything moves on 32 days.
    const push = 32;
    expect(getNextStorm(averages, { periodStartDate: '2026-03-01' }, [], '2026-04-12')).toEqual({
      expected: '2026-04-30',
      earliest: addDays('2026-03-01', averages.earliestLength + push),
      latest: addDays('2026-03-01', averages.latestLength + push),
      late: false,
      due: false,
    });
    // Its end logged on that day: the same next storm, days later.
    const ended = { periodStartDate: '2026-03-01', periodEndDate: '2026-04-12' };
    expect(getNextStorm(averages, ended, [], '2026-04-20').expected).toBe('2026-04-30');
  });
});

describe('getForecastDayInfo — no storm range shown', () => {
  // The forecast range greyed out most of a month (TEST_FINDINGS P6): a day carries no mark for it.
  const currentCycle: CurrentCycle = { periodStartDate: '2026-03-01', periodEndDate: '2026-03-05' };
  const averages = getEffectiveAverages([], currentCycle.periodStartDate, fallback);

  it('gives a coming day inside the range only its date, season, cycle day and weather', () => {
    const date = addDays(currentCycle.periodStartDate, averages.earliestLength);
    const { day } = getForecastDayInfo(fallback, currentCycle, [], date, '2026-03-10');
    expect(Object.keys(day).sort()).toEqual(['cycleDay', 'date', 'isToday', 'phase', 'weather']);
  });
});
