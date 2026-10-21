import { getCycleLengths, getEffectiveAverages } from '../cycleStats';
import { getCycleStatus } from '../cycleStatus';
import { addDays, parseISODate } from '../dateMath';
import { getCurrentCycleSummary, getDayStatus, getMonthForecast, getPassedCycles } from '../forecast';
import { getDailyPhaseContent, getSeasonDay } from '../phaseContent';
import {
  addStorm,
  canAddStormOn,
  canSaveStorm,
  CycleLog,
  deleteStorm,
  editStorm,
  findStormOn,
  followPhoneDay,
  getEndBounds,
  getFittingEnd,
  getNoEndLabel,
  getStartBounds,
  mayHaveNoEnd,
  isInBounds,
  isLatestStart,
  getUpdateTarget,
  isValidCycleLog,
  repairCycleLog,
  StormResult,
} from '../stormLog';
import { CycleSettings } from '../types';

const settings: CycleSettings = { averageCycleLength: 28, averagePeriodLength: 5 };
const today = '2026-09-27';

function applied(result: StormResult): CycleLog {
  if (!result.ok) throw new Error(`refused: ${result.reason}`);
  return result.log;
}

// Everything Home, Season, Forecast and Your cycles compute from the log; throws if any of it does.
// Home's tiles look 3 days ahead; a longer look also covers Your cycles and the Forecast month.
function renderScreens(log: CycleLog, todayISO: string, days = 60) {
  const { currentCycle, history } = log;
  const averages = getEffectiveAverages(history, currentCycle.periodStartDate, settings);
  const status = getCycleStatus(settings, currentCycle, history, todayISO);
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

// Three storms: two past ones and the current one, ended.
const three: CycleLog = {
  history: [
    { periodStartDate: '2026-07-01', periodEndDate: '2026-07-05' },
    { periodStartDate: '2026-07-30', periodEndDate: '2026-08-03' },
  ],
  currentCycle: { periodStartDate: '2026-08-28', periodEndDate: '2026-09-01' },
};

describe('addStorm', () => {
  it('starts a new cycle after the last storm', () => {
    expect(applied(addStorm(three, { periodStartDate: '2026-09-25' }, today))).toEqual({
      history: [...three.history, three.currentCycle],
      currentCycle: { periodStartDate: '2026-09-25' },
    });
  });

  it('fits a forgotten storm between two older ones', () => {
    const log = applied(addStorm(three, { periodStartDate: '2026-07-15', periodEndDate: '2026-07-18' }, today));
    expect(log.history.map((storm) => storm.periodStartDate)).toEqual(['2026-07-01', '2026-07-15', '2026-07-30']);
    expect(log.currentCycle).toEqual(three.currentCycle);
  });

  it('can go before the oldest storm', () => {
    const log = applied(addStorm(three, { periodStartDate: '2026-06-02', periodEndDate: '2026-06-06' }, today));
    expect(log.history[0]).toEqual({ periodStartDate: '2026-06-02', periodEndDate: '2026-06-06' });
  });

  it.each([
    ['inside a storm', '2026-07-03', false],
    ['on a storm\'s last day', '2026-08-03', false],
    ['the day after a storm', '2026-08-04', true],
    ['today', today, true],
    ['tomorrow', '2026-09-28', false],
  ])('starting %s: allowed %s', (_, date, allowed) => {
    expect(canAddStormOn(three, date, today)).toBe(allowed);
    expect(addStorm(three, { periodStartDate: date }, today).ok).toBe(allowed);
  });

  it('refuses an end that runs into the next storm', () => {
    expect(getEndBounds(three, null, '2026-07-20', today)).toEqual({ min: '2026-07-20', max: '2026-07-29' });
    expect(addStorm(three, { periodStartDate: '2026-07-20', periodEndDate: '2026-07-30' }, today).ok).toBe(false);
  });

  it('lets a new storm start after one never marked over, which keeps no end', () => {
    const open: CycleLog = { history: [], currentCycle: { periodStartDate: '2026-08-28' } };
    expect(canAddStormOn(open, '2026-08-29', today)).toBe(true);
    expect(applied(addStorm(open, { periodStartDate: '2026-09-25' }, today))).toEqual({
      history: [{ periodStartDate: '2026-08-28' }],
      currentCycle: { periodStartDate: '2026-09-25' },
    });
  });

  it('allows a short cycle: there is no minimum length', () => {
    const log = applied(addStorm(three, { periodStartDate: '2026-09-05' }, today));
    expect(getCycleLengths(log.history, log.currentCycle.periodStartDate)).toEqual([29, 29, 8]);
  });
});

describe('editStorm', () => {
  it('ends the storm under way, and reopens it', () => {
    const underWay: CycleLog = { history: [], currentCycle: { periodStartDate: '2026-09-20' } };
    const ended = applied(editStorm(underWay, 0, { periodStartDate: '2026-09-20', periodEndDate: '2026-09-24' }, today));
    expect(ended.currentCycle.periodEndDate).toBe('2026-09-24');
    expect(applied(editStorm(ended, 0, { periodStartDate: '2026-09-20' }, today))).toEqual(underWay);
  });

  it('moves a past storm between its neighbours', () => {
    expect(getStartBounds(three, 1, today)).toEqual({ min: '2026-07-06', max: '2026-08-27' });
    const log = applied(editStorm(three, 1, { periodStartDate: '2026-07-27', periodEndDate: '2026-07-31' }, today));
    expect(log.history[1]).toEqual({ periodStartDate: '2026-07-27', periodEndDate: '2026-07-31' });
  });

  it('gives the oldest storm no earlier limit, and the latest one today', () => {
    expect(getStartBounds(three, 0, today)).toEqual({ min: undefined, max: '2026-07-29' });
    expect(getStartBounds(three, 2, today)).toEqual({ min: '2026-08-04', max: today });
    expect(getEndBounds(three, 2, '2026-08-28', today)).toEqual({ min: '2026-08-28', max: today });
  });

  it('refuses an overlap, an end before the start, and a day after today', () => {
    expect(editStorm(three, 1, { periodStartDate: '2026-07-04', periodEndDate: '2026-07-08' }, today).ok).toBe(false);
    expect(editStorm(three, 1, { periodStartDate: '2026-07-30', periodEndDate: '2026-07-29' }, today).ok).toBe(false);
    expect(editStorm(three, 2, { periodStartDate: '2026-08-28', periodEndDate: '2026-09-28' }, today).ok).toBe(false);
    expect(editStorm(three, 3, { periodStartDate: '2026-09-20' }, today).ok).toBe(false);
  });
});

describe('deleteStorm', () => {
  it('merges a past storm\'s cycle into the one before', () => {
    const log = applied(deleteStorm(three, 1));
    expect(log).toEqual({ history: [three.history[0]], currentCycle: three.currentCycle });
    expect(getCycleLengths(log.history, log.currentCycle.periodStartDate)).toEqual([58]);
  });

  it('makes the storm before the current one when the latest is deleted', () => {
    expect(applied(deleteStorm(three, 2))).toEqual({ history: [three.history[0]], currentCycle: three.history[1] });
  });

  it('keeps the only storm (it can be moved, not deleted)', () => {
    expect(deleteStorm({ history: [], currentCycle: { periodStartDate: today } }, 0).ok).toBe(false);
  });
});

describe('getUpdateTarget', () => {
  it('opens the storm under way, or the one today belongs to', () => {
    expect(getUpdateTarget({ history: three.history, currentCycle: { periodStartDate: '2026-09-20' } }, today)).toBe(2);
    const endsToday = { history: three.history, currentCycle: { periodStartDate: '2026-09-25', periodEndDate: today } };
    expect(getUpdateTarget(endsToday, today)).toBe(2);
  });

  it('adds a new storm once the latest one is over', () => {
    expect(getUpdateTarget(three, today)).toBeNull();
  });
});

describe('findStormOn', () => {
  it('finds the storm a day is inside', () => {
    expect(findStormOn(three, '2026-07-01', today)).toBe(0);
    expect(findStormOn(three, '2026-08-03', today)).toBe(1);
    expect(findStormOn(three, '2026-09-01', today)).toBe(2);
    expect(findStormOn(three, '2026-08-10', today)).toBeNull();
  });

  it('runs the storm under way up to today, a never-ended past one only on its start', () => {
    const open = { history: [{ periodStartDate: '2026-08-20' }], currentCycle: { periodStartDate: '2026-09-20' } };
    expect(findStormOn(open, '2026-09-27', today)).toBe(1);
    expect(findStormOn(open, '2026-09-28', today)).toBeNull();
    expect(findStormOn(open, '2026-08-20', today)).toBe(0);
    expect(findStormOn(open, '2026-08-21', today)).toBeNull();
  });
});

describe('isLatestStart', () => {
  it('is only true after every other storm', () => {
    expect(isLatestStart(three, null, '2026-09-25')).toBe(true);
    expect(isLatestStart(three, null, '2026-07-20')).toBe(false);
    expect(isLatestStart(three, 2, '2026-08-20')).toBe(true); // moving the latest storm itself
    expect(isLatestStart(three, 1, '2026-08-20')).toBe(false);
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
    // The logged end survives the collapse (S4): the storm doesn't reopen.
    expect(repaired).toEqual({ history: [], currentCycle: { periodStartDate: today, periodEndDate: today } });
    expect(() => renderScreens(repaired, today)).not.toThrow();
  });

  it('keeps a logged end when the storms sharing a start collapse, so the storm never reopens', () => {
    const broken: CycleLog = {
      history: [{ periodStartDate: '2026-01-01', periodEndDate: '2026-01-05' }],
      currentCycle: { periodStartDate: '2026-01-01' },
    };
    expect(repairCycleLog(broken)).toEqual({
      history: [],
      currentCycle: { periodStartDate: '2026-01-01', periodEndDate: '2026-01-05' },
    });
  });

  it('prefers the latest of the duplicates\' ends', () => {
    const broken: CycleLog = {
      history: [
        { periodStartDate: '2026-01-01', periodEndDate: '2026-01-04' },
        { periodStartDate: '2026-01-01', periodEndDate: '2026-01-06' },
      ],
      currentCycle: { periodStartDate: '2026-02-01' },
    };
    expect(repairCycleLog(broken).history).toEqual([{ periodStartDate: '2026-01-01', periodEndDate: '2026-01-06' }]);
  });

  it('does not carry an end that falls before its start', () => {
    const broken: CycleLog = {
      history: [{ periodStartDate: '2026-01-01', periodEndDate: '2025-12-30' }],
      currentCycle: { periodStartDate: '2026-01-01' },
    };
    expect(repairCycleLog(broken)).toEqual({ history: [], currentCycle: { periodStartDate: '2026-01-01' } });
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
      currentCycle: { periodStartDate: today, periodEndDate: today }, // the duplicate's end is kept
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

describe('random storm changes', () => {
  // Small seeded generator so a failure can be replayed.
  function random(seed: number) {
    return () => {
      seed = (seed + 0x6d2b79f5) | 0;
      let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  // Any storm, any dates near today: whatever the bounds offer must be accepted, and any change
  // the rules accept must leave a valid log the screens can draw.
  it.each(Array.from({ length: 300 }, (_, i) => i + 1))('seed %i keeps the log valid and the screens working', (seed) => {
    const next = random(seed);
    const pick = <T,>(items: T[]) => items[Math.floor(next() * items.length)];

    let day = '2026-01-01';
    let log: CycleLog = { currentCycle: { periodStartDate: day }, history: [] };

    for (let step = 0; step < 60; step++) {
      day = addDays(day, pick([0, 0, 0, 1, 2, 5, 12, 25])); // same-day changes are common on purpose
      const start = addDays(day, -pick([-1, 0, 0, 1, 2, 3, 6, 10, 30, 60]));
      const end = pick([undefined, start, addDays(start, pick([-1, 1, 3, 5, 9]))]);
      const storm = end === undefined ? { periodStartDate: start } : { periodStartDate: start, periodEndDate: end };
      const count = log.history.length + 1;
      const index = Math.floor(next() * count);
      const action = pick(['add', 'add', 'edit', 'edit', 'delete'] as const);

      const fits =
        action === 'add'
          ? canAddStormOn(log, start, day) && (end === undefined || isInBounds(end, getEndBounds(log, null, start, day)))
          : action === 'edit'
            ? isInBounds(start, getStartBounds(log, index, day)) &&
              (end === undefined || isInBounds(end, getEndBounds(log, index, start, day)))
            : count > 1;

      const before = log;
      const result =
        action === 'add'
          ? addStorm(log, storm, day)
          : action === 'edit'
            ? editStorm(log, index, storm, day)
            : deleteStorm(log, index);
      if (fits && !result.ok) throw new Error(`seed ${seed}, step ${step}: ${action} offered but refused`);
      if (action === 'add') expect(result.ok).toBe(fits); // adding: the bounds are exactly the rules
      if (result.ok) log = result.log;
      else expect(log).toBe(before); // a refused change changes nothing

      if (!isValidCycleLog(log)) throw new Error(`seed ${seed}, step ${step}: invalid log ${JSON.stringify(log)}`);
      const { averages } = renderScreens(log, day, step % 10 === 9 ? 60 : 3);
      expect(averages.cycleLength).toBeGreaterThan(0);
    }
  });
});

describe('storm form rules', () => {
  // Two past storms (the second one's end never logged), then the current one, under way.
  const log: CycleLog = {
    history: [{ periodStartDate: '2026-08-01', periodEndDate: '2026-08-05' }, { periodStartDate: '2026-08-29' }],
    currentCycle: { periodStartDate: '2026-09-25' },
  };

  describe('getNoEndLabel', () => {
    it('offers "Not ended yet" to the latest storm, a new one after it included', () => {
      expect(getNoEndLabel(log, 2, '2026-09-25')).toBe('Not ended yet');
      expect(getNoEndLabel(log, null, '2026-09-27')).toBe('Not ended yet');
    });

    it('offers "Not logged" to a past storm never ended, nothing to one ended', () => {
      expect(getNoEndLabel(log, 1, '2026-08-29')).toBe('Not logged');
      expect(getNoEndLabel(log, 0, '2026-08-01')).toBeUndefined();
    });

    it('needs an end for a new storm slotted before the latest', () => {
      expect(getNoEndLabel(log, null, '2026-08-15')).toBeUndefined();
    });
  });

  describe('getFittingEnd', () => {
    it('keeps an end that still fits, and clamps one that no longer does', () => {
      expect(getFittingEnd(log, 0, '2026-08-02', '2026-08-05', 5, today)).toBe('2026-08-05');
      expect(getFittingEnd(log, 0, '2026-08-10', '2026-08-05', 5, today)).toBe('2026-08-10');
      expect(getFittingEnd(log, 0, '2026-08-20', '2026-09-10', 5, today)).toBe('2026-08-28'); // the day before the next storm
    });

    it('leaves no end where none is allowed, else gives the usual length', () => {
      expect(getFittingEnd(log, null, '2026-09-27', undefined, 5, today)).toBeUndefined();
      expect(getFittingEnd(log, null, '2026-08-15', undefined, 5, today)).toBe('2026-08-19');
      expect(getFittingEnd(log, null, '2026-08-25', undefined, 5, today)).toBe('2026-08-28');
    });
  });

  describe('mayHaveNoEnd', () => {
    it('is true for a new storm, the latest one and a past one never ended', () => {
      expect(mayHaveNoEnd(log, null)).toBe(true);
      expect(mayHaveNoEnd(log, 2)).toBe(true);
      expect(mayHaveNoEnd(log, 1)).toBe(true);
      expect(mayHaveNoEnd(log, 0)).toBe(false);
    });
  });

  describe('canSaveStorm', () => {
    it('saves what the calendar offers', () => {
      expect(canSaveStorm(log, null, '2026-08-15', '2026-08-19', today)).toBe(true);
      expect(canSaveStorm(log, 2, '2026-09-25', undefined, today)).toBe(true);
      expect(canSaveStorm(log, 0, '2026-08-02', '2026-08-06', today)).toBe(true);
    });

    it('refuses a start on another storm, an end out of bounds, or no end where one is needed', () => {
      expect(canSaveStorm(log, null, '2026-08-03', '2026-08-04', today)).toBe(false);
      expect(canSaveStorm(log, 0, '2026-08-02', '2026-08-30', today)).toBe(false);
      expect(canSaveStorm(log, 0, '2026-08-02', undefined, today)).toBe(false);
      expect(canSaveStorm(log, null, '2026-08-15', undefined, today)).toBe(false);
    });

    it('agrees with the save itself', () => {
      for (const [index, start, end] of [
        [null, '2026-08-15', '2026-08-19'],
        [2, '2026-09-25', undefined],
        [0, '2026-08-02', '2026-08-06'],
      ] as const) {
        const storm = end ? { periodStartDate: start, periodEndDate: end } : { periodStartDate: start };
        const result = index === null ? addStorm(log, storm, today) : editStorm(log, index, storm, today);
        expect(result.ok).toBe(true);
      }
    });
  });
});

describe('the phone’s date going back (TEST_FINDINGS E32, E33)', () => {
  // A storm logged on Sep 28, then the phone reads Sep 27: flying west over the date line.
  const ahead: CycleLog = { history: three.history, currentCycle: { periodStartDate: '2026-09-28' } };

  it('moves a storm logged for tomorrow to today, start and end', () => {
    expect(followPhoneDay(ahead, today)).toEqual({ ...ahead, currentCycle: { periodStartDate: today } });
    const ended: CycleLog = { ...ahead, currentCycle: { periodStartDate: '2026-09-28', periodEndDate: '2026-09-28' } };
    expect(followPhoneDay(ended, today)?.currentCycle).toEqual({ periodStartDate: today, periodEndDate: today });
    const endTomorrow: CycleLog = { ...three, currentCycle: { periodStartDate: '2026-09-25', periodEndDate: '2026-09-28' } };
    expect(followPhoneDay(endTomorrow, today)?.currentCycle).toEqual({ periodStartDate: '2026-09-25', periodEndDate: today });
  });

  it('moves nothing when nothing is ahead, for a wrong clock (two days or more), or into another storm', () => {
    expect(followPhoneDay(three, today)).toBeNull();
    expect(followPhoneDay({ ...ahead, currentCycle: { periodStartDate: '2026-09-29' } }, today)).toBeNull();
    const touching: CycleLog = {
      history: [...three.history, { periodStartDate: '2026-09-20', periodEndDate: today }],
      currentCycle: { periodStartDate: '2026-09-28' },
    };
    expect(followPhoneDay(touching, today)).toBeNull();
  });

  it('never lets a storm already logged after today block a save', () => {
    const wrongClock = '2026-09-20'; // the storm of Aug 28 – Sep 1 is long past, Sep 28 is "ahead"
    const added = addStorm(ahead, { periodStartDate: '2026-09-10', periodEndDate: '2026-09-12' }, wrongClock);
    expect(added.ok).toBe(true);
    expect(addStorm(ahead, { periodStartDate: '2026-09-21' }, wrongClock).ok).toBe(false); // the storm saved still can't be after today
  });

  it('offers no day after today, even before a storm logged after today', () => {
    const wrongClock = '2026-09-20';
    expect(getStartBounds(ahead, 1, wrongClock).max).toBe(wrongClock);
    expect(getEndBounds(ahead, 1, '2026-07-30', wrongClock).max).toBe(wrongClock);
  });

  it('reads the days from today up to a storm logged after today as Home does: storm day 1', () => {
    const wrongClock = '2026-09-25';
    const day = getDayStatus(settings, ahead.currentCycle, ahead.history, wrongClock, wrongClock);
    expect(day).toMatchObject({ cycleDay: 1, cycleStartDate: '2026-09-28', status: { kind: 'period', dayOfPeriod: 1 } });
    expect(day.status).toEqual(getCycleStatus(settings, ahead.currentCycle, ahead.history, wrongClock));
  });
});
