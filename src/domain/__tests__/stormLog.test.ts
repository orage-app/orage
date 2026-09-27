import { getCycleLengths, getEffectiveAverages } from '../cycleStats';
import { getCycleStatus } from '../cycleStatus';
import { addDays, parseISODate } from '../dateMath';
import { getCurrentCycleSummary, getDayStatus, getMonthForecast, getPassedCycles } from '../forecast';
import { getDailyPhaseContent, getSeasonDay } from '../phaseContent';
import {
  CycleLog,
  endStorm,
  getNewStormBounds,
  getRecentDays,
  getStormEndBounds,
  isSoonAfterStorm,
  isValidCycleLog,
  reopenStorm,
  repairCycleLog,
  RECENT_DAY_COUNT,
  SOON_AFTER_STORM_DAYS,
  startStorm,
  StormResult,
} from '../stormLog';
import { CycleSettings } from '../types';

const settings: CycleSettings = { averageCycleLength: 28, averagePeriodLength: 5 };
const today = '2026-09-27';

function applied(result: StormResult): CycleLog {
  if (!result.ok) throw new Error(`refused: ${result.reason}`);
  return result.log;
}

// Everything Home, Season, Forecast and Passed cycles compute from the log; throws if any of it does.
// Home's tiles look 3 days ahead; a longer look also covers Passed cycles and the Forecast month.
function renderScreens(log: CycleLog, todayISO: string, days = 60) {
  const { currentCycle, history } = log;
  const averages = getEffectiveAverages(history, currentCycle.periodStartDate, settings);
  const status = getCycleStatus(settings, currentCycle, history, parseISODate(todayISO));
  const season = getSeasonDay(status, averages.periodLength);
  getDailyPhaseContent(season.phase, season.dayWithinPhase, season.stage);
  getCurrentCycleSummary(currentCycle, todayISO);
  for (let i = 0; i < days; i++) getDayStatus(settings, currentCycle, history, addDays(todayISO, i), todayISO);
  if (days <= 3) return { averages, status };
  getPassedCycles(settings, currentCycle, history);
  const date = parseISODate(todayISO);
  getMonthForecast(settings, currentCycle, history, date.getUTCFullYear(), date.getUTCMonth() + 1, todayISO);
  return { averages, status };
}

describe('the same-day sequence: stop, start, stop, start', () => {
  // What the Update sheet offers after each step, applied in order, all on the same day.
  const initial: CycleLog = { currentCycle: { periodStartDate: today }, history: [] };

  it('never adds a cycle: "It started" the day it stopped becomes "It wasn\'t over"', () => {
    let log = applied(endStorm(initial, today, today));
    expect(getNewStormBounds(log.currentCycle, today)).toBeNull(); // no day fits a new storm
    expect(startStorm(log, today, today).ok).toBe(false);

    log = applied(reopenStorm(log));
    log = applied(endStorm(log, today, today));
    log = applied(reopenStorm(log));

    expect(log).toEqual({ currentCycle: { periodStartDate: today }, history: [] });
    expect(() => renderScreens(log, today)).not.toThrow();
  });

  it('also holds for a storm that started days earlier', () => {
    const earlier: CycleLog = { currentCycle: { periodStartDate: addDays(today, -3) }, history: [] };
    let log = applied(endStorm(earlier, today, today));
    expect(startStorm(log, today, today).ok).toBe(false);
    log = applied(reopenStorm(log));
    expect(log).toEqual(earlier);
  });
});

describe('endStorm', () => {
  const underWay: CycleLog = { currentCycle: { periodStartDate: '2026-09-20' }, history: [] };

  it.each([
    ['the start day', '2026-09-20', true],
    ['a day in between', '2026-09-24', true],
    ['today', today, true],
    ['the day before the start', '2026-09-19', false],
    ['tomorrow', '2026-09-28', false],
  ])('on %s: allowed %s', (_, date, allowed) => {
    expect(endStorm(underWay, date, today).ok).toBe(allowed);
  });

  it('refuses a second stop once the storm has ended', () => {
    const ended = applied(endStorm(underWay, '2026-09-24', today));
    expect(getStormEndBounds(ended.currentCycle, today)).toBeNull();
    expect(endStorm(ended, '2026-09-25', today).ok).toBe(false);
  });
});

describe('startStorm', () => {
  const ended: CycleLog = { currentCycle: { periodStartDate: '2026-08-01', periodEndDate: '2026-08-05' }, history: [] };

  it.each([
    ['the day after it ended', '2026-08-06', true],
    ['today', today, true],
    ['the day it ended', '2026-08-05', false],
    ['inside the storm', '2026-08-03', false],
    ['tomorrow', '2026-09-28', false],
  ])('on %s: allowed %s', (_, date, allowed) => {
    expect(startStorm(ended, date, today).ok).toBe(allowed);
  });

  it('moves the current cycle into history and starts a new one', () => {
    expect(applied(startStorm(ended, '2026-08-29', today))).toEqual({
      history: [{ periodStartDate: '2026-08-01', periodEndDate: '2026-08-05' }],
      currentCycle: { periodStartDate: '2026-08-29' },
    });
  });

  it('refuses while a storm is under way (it has to stop first)', () => {
    const underWay: CycleLog = { currentCycle: { periodStartDate: '2026-09-20' }, history: [] };
    expect(getNewStormBounds(underWay.currentCycle, today)).toBeNull();
    expect(startStorm(underWay, today, today).ok).toBe(false);
  });

  it('allows a short cycle: there is no minimum length', () => {
    const log = applied(startStorm(ended, '2026-08-09', today));
    expect(getCycleLengths(log.history, log.currentCycle.periodStartDate)).toEqual([8]);
  });
});

describe('isSoonAfterStorm', () => {
  const cycle = { periodStartDate: '2026-08-01', periodEndDate: '2026-08-05' };

  it(`asks "same storm or new cycle" for a start within ${SOON_AFTER_STORM_DAYS} days of the end`, () => {
    expect(isSoonAfterStorm(cycle, '2026-08-06')).toBe(true);
    expect(isSoonAfterStorm(cycle, addDays('2026-08-05', SOON_AFTER_STORM_DAYS - 1))).toBe(true);
    expect(isSoonAfterStorm(cycle, addDays('2026-08-05', SOON_AFTER_STORM_DAYS))).toBe(false);
  });
});

describe('reopenStorm', () => {
  it('clears the end and keeps the start', () => {
    const log: CycleLog = { currentCycle: { periodStartDate: '2026-09-20', periodEndDate: '2026-09-24' }, history: [] };
    expect(applied(reopenStorm(log)).currentCycle).toEqual({ periodStartDate: '2026-09-20' });
  });

  it('refuses while the storm is still under way', () => {
    expect(reopenStorm({ currentCycle: { periodStartDate: '2026-09-20' }, history: [] }).ok).toBe(false);
  });
});

describe('getRecentDays', () => {
  it('lists newest first, capped at RECENT_DAY_COUNT', () => {
    const days = getRecentDays({ min: '2026-01-01', max: today });
    expect(days).toHaveLength(RECENT_DAY_COUNT);
    expect(days[0]).toBe(today);
    expect(days[1]).toBe('2026-09-26');
  });

  it('stops at the earliest allowed day', () => {
    expect(getRecentDays({ min: '2026-09-25', max: today })).toEqual([today, '2026-09-26', '2026-09-25']);
  });
});

describe('repairCycleLog', () => {
  it('fixes the log the old same-day taps saved (three 0-day cycles), which crashed Home', () => {
    const broken: CycleLog = {
      history: [
        { periodStartDate: today, periodEndDate: today },
        { periodStartDate: today, periodEndDate: today },
        { periodStartDate: today, periodEndDate: today },
      ],
      currentCycle: { periodStartDate: today },
    };
    expect(isValidCycleLog(broken)).toBe(false);

    const repaired = repairCycleLog(broken);
    expect(repaired).toEqual({ history: [], currentCycle: { periodStartDate: today } });
    expect(() => renderScreens(repaired, today)).not.toThrow();
  });

  it('keeps an earlier cycle and trims its end to the day before the next start', () => {
    const broken: CycleLog = {
      history: [
        { periodStartDate: '2026-09-01', periodEndDate: today },
        { periodStartDate: today, periodEndDate: today },
      ],
      currentCycle: { periodStartDate: today },
    };
    expect(repairCycleLog(broken)).toEqual({
      history: [{ periodStartDate: '2026-09-01', periodEndDate: '2026-09-26' }],
      currentCycle: { periodStartDate: today },
    });
  });

  it('drops an end that falls before its start', () => {
    const broken: CycleLog = { history: [], currentCycle: { periodStartDate: '2026-09-20', periodEndDate: '2026-09-18' } };
    expect(repairCycleLog(broken).currentCycle).toEqual({ periodStartDate: '2026-09-20' });
  });

  it('returns a valid log unchanged (same object, so nothing is rewritten)', () => {
    const log: CycleLog = {
      history: [{ periodStartDate: '2026-08-01', periodEndDate: '2026-08-05' }],
      currentCycle: { periodStartDate: '2026-08-29' },
    };
    expect(repairCycleLog(log)).toBe(log);
  });
});

describe('random tap sequences', () => {
  // Small seeded generator so a failure can be replayed.
  function random(seed: number) {
    return () => {
      seed = (seed + 0x6d2b79f5) | 0;
      let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  it.each(Array.from({ length: 300 }, (_, i) => i + 1))('seed %i keeps the log valid and the screens working', (seed) => {
    const next = random(seed);
    const pick = <T,>(items: T[]) => items[Math.floor(next() * items.length)];

    let day = '2026-01-01';
    let log: CycleLog = { currentCycle: { periodStartDate: day }, history: [] };

    for (let step = 0; step < 60; step++) {
      day = addDays(day, pick([0, 0, 0, 1, 2, 5, 12, 25])); // same-day taps are common on purpose
      // Any date, valid or not, near today: the rules must refuse the wrong ones.
      const date = addDays(day, -pick([-1, 0, 0, 1, 2, 3, 6, 10, 30]));
      const action = pick(['start', 'stop', 'reopen'] as const);

      const before = log;
      const result =
        action === 'start' ? startStorm(log, date, day) : action === 'stop' ? endStorm(log, date, day) : reopenStorm(log);
      if (result.ok) log = result.log;
      else expect(log).toBe(before); // a refused tap changes nothing

      if (!isValidCycleLog(log)) throw new Error(`seed ${seed}, step ${step}: invalid log ${JSON.stringify(log)}`);
      const { averages } = renderScreens(log, day, step % 10 === 9 ? 60 : 3);
      expect(averages.cycleLength).toBeGreaterThan(0);
    }
  });
});
