import {
  checkCycleLog,
  checkDayLog,
  checkDayLogs,
  checkJournal,
  checkLightRainDays,
  checkOneOf,
  checkReminderPrefs,
  checkRemindersOffered,
  checkSettings,
  isISODay,
} from '../dataValidation';
import { DEFAULT_REMINDER_PREFS, NO_REMINDERS_OFFERED } from '../reminders';
import { isValidCycleLog } from '../stormLog';
import { DayLog } from '../types';

describe('isISODay', () => {
  it('takes real days written as the app writes them', () => {
    expect(isISODay('2026-10-12')).toBe(true);
    expect(isISODay('2028-02-29')).toBe(true);
  });

  it('refuses days that do not exist, other shapes and other types', () => {
    for (const value of ['2026-02-30', '2026-13-01', '2026-1-01', '2026-10-12T00:00:00Z', '', 20261012, null, undefined]) {
      expect(isISODay(value)).toBe(false);
    }
  });
});

describe('checkSettings', () => {
  it('keeps settings as the app writes them', () => {
    const settings = { averageCycleLength: 32, averagePeriodLength: 6, cycleVaries: true, keptLongCycles: ['2026-03-01'] };
    expect(checkSettings(settings)).toEqual({ value: settings, dropped: false });
  });

  it('brings lengths within the steppers’ limits', () => {
    expect(checkSettings({ averageCycleLength: 400, averagePeriodLength: 0 }).value).toEqual({
      averageCycleLength: 180,
      averagePeriodLength: 1,
    });
  });

  it('cannot use settings without both lengths', () => {
    for (const saved of [null, [], 'x', { averageCycleLength: 28 }, { averageCycleLength: '28', averagePeriodLength: 5 }]) {
      expect(checkSettings(saved)).toEqual({ value: undefined, dropped: true });
    }
    expect(checkSettings({ averageCycleLength: NaN, averagePeriodLength: 5 }).value).toBeUndefined();
  });

  it('drops a bad switch or bad kept days, keeping the rest', () => {
    const checked = checkSettings({ averageCycleLength: 28, averagePeriodLength: 5, cycleVaries: 'yes', keptLongCycles: ['2026-03-01', 'x'] });
    expect(checked).toEqual({ value: { averageCycleLength: 28, averagePeriodLength: 5, keptLongCycles: ['2026-03-01'] }, dropped: true });
  });

  it('leaves out fields the app does not know', () => {
    expect(checkSettings({ averageCycleLength: 28, averagePeriodLength: 5, extra: 1 })).toEqual({
      value: { averageCycleLength: 28, averagePeriodLength: 5 },
      dropped: false,
    });
  });
});

describe('checkCycleLog', () => {
  const history = [
    { periodStartDate: '2026-07-01', periodEndDate: '2026-07-05' },
    { periodStartDate: '2026-07-29', periodEndDate: '2026-08-02' },
  ];
  const current = { periodStartDate: '2026-08-27' };

  it('keeps a log as the app writes it', () => {
    expect(checkCycleLog(current, history)).toEqual({ value: { currentCycle: current, history }, dropped: false });
  });

  it('is no log at all before onboarding', () => {
    expect(checkCycleLog(undefined, undefined)).toEqual({ value: undefined, dropped: false });
    expect(checkCycleLog(undefined, [])).toEqual({ value: undefined, dropped: false });
  });

  // Pain test MAJ-3: an unreadable current storm key must not delete the history beside it; the
  // latest storm left becomes the current one, and both keys are set aside (dropped) to recover.
  it('falls back to the latest storm left when the current key reads back unreadable', () => {
    expect(checkCycleLog(null, history)).toEqual({
      value: { currentCycle: history[1], history: [history[0]] },
      dropped: true,
    });
    expect(checkCycleLog(undefined, history)).toEqual({
      value: { currentCycle: history[1], history: [history[0]] },
      dropped: true,
    });
  });

  it('reads a missing history as none', () => {
    expect(checkCycleLog(current, undefined)).toEqual({ value: { currentCycle: current, history: [] }, dropped: false });
  });

  it('drops storms that are not real days, keeping the others', () => {
    const checked = checkCycleLog(current, [...history, { periodStartDate: '2026-02-31' }, 'x', { periodStartDate: '2026-08-10', periodEndDate: 5 }]);
    expect(checked).toEqual({ value: { currentCycle: current, history }, dropped: true });
  });

  it('falls back to the latest storm left when the current one is unusable', () => {
    expect(checkCycleLog({ periodStartDate: 'soon' }, history)).toEqual({
      value: { currentCycle: history[1], history: [history[0]] },
      dropped: true,
    });
    expect(checkCycleLog({ periodStartDate: 'soon' }, [])).toEqual({ value: undefined, dropped: true });
  });

  it('puts storms back in order by the storm rules (a repair, nothing dropped)', () => {
    const checked = checkCycleLog(current, [history[1], history[0], { periodStartDate: '2026-07-01' }]);
    expect(checked.dropped).toBe(false);
    expect(checked.value).toEqual({ currentCycle: current, history });
    expect(isValidCycleLog(checked.value!)).toBe(true);
  });

  it('drops an end before its start (a repair)', () => {
    const checked = checkCycleLog({ periodStartDate: '2026-08-27', periodEndDate: '2026-08-20' }, []);
    expect(checked).toEqual({ value: { currentCycle: { periodStartDate: '2026-08-27' }, history: [] }, dropped: false });
  });
});

describe('checkDayLog', () => {
  const page: DayLog = {
    date: '2026-06-03',
    sky: { painting: 'day-03-a', phase: 'menstrual', weather: 'Steady rain' },
    mood: ['sofa', 'rain'],
    notes: 'Slow day.',
  };

  it('keeps pages as the app writes them', () => {
    expect(checkDayLog(page)).toEqual(page);
    expect(checkDayLog({ date: '2026-06-04', skipped: true })).toEqual({ date: '2026-06-04', skipped: true });
    expect(checkDayLog({ date: '2026-06-04', flow: 'light', symptoms: ['cramps'] })).toEqual({
      date: '2026-06-04',
      flow: 'light',
      symptoms: ['cramps'],
    });
  });

  it('gives skies saved before the painting ids the painting they showed', () => {
    // Day 2's second painting in the old table was day-02-a.
    const legacy = { date: '2026-06-02', sky: { referenceDay: 2, variant: 1, phase: 'menstrual', weather: 'Peak storm' } };
    expect(checkDayLog(legacy)?.sky).toEqual({ painting: 'day-02-a', phase: 'menstrual', weather: 'Peak storm' });
  });

  it('falls back to the first painting when a legacy index is gone', () => {
    const legacy = { date: '2026-06-02', sky: { referenceDay: 9, variant: 4, phase: 'follicular', weather: 'Bright' } };
    expect(checkDayLog(legacy)?.sky?.painting).toBe('day-09');
  });

  it('cannot use a page with anything the app does not write', () => {
    const bad: unknown[] = [
      null,
      { ...page, date: '2026-06-31' },
      { ...page, sky: { ...page.sky, painting: 'day-99' } },
      { ...page, sky: { ...page.sky, phase: 'monsoon' } },
      { ...page, sky: { phase: 'menstrual', weather: 'Rain' } },
      { ...page, mood: ['sofa', 'unicorn'] },
      { ...page, mood: ['sofa', 'sofa'] },
      { ...page, mood: ['sofa', 'rain', 'sun', 'moon', 'cloud'] },
      { ...page, mood: 'sofa' },
      { ...page, notes: 42 },
      { ...page, skipped: 'yes' },
      { ...page, flow: 'torrential' },
      { ...page, symptoms: [1] },
    ];
    for (const value of bad) expect(checkDayLog(value)).toBeUndefined();
  });

  // Pain test MAJ-2: `in` walked the prototype chain, so a hand-crafted backup could save
  // 'toString' as a painting with any weather text beside it.
  it('refuses painting names that only the prototype chain has', () => {
    expect(checkDayLog({ ...page, sky: { painting: 'toString', phase: 'menstrual', weather: 'Sunny' } })).toBeUndefined();
    expect(checkDayLog({ ...page, sky: { painting: 'constructor', phase: 'menstrual', weather: 'Sunny' } })).toBeUndefined();
    expect(checkDayLog({ ...page, sky: { painting: '__proto__', phase: 'menstrual', weather: 'Sunny' } })).toBeUndefined();
  });

  it('leaves out fields the app does not know', () => {
    expect(checkDayLog({ date: '2026-06-04', skipped: true, secret: 'x' })).toEqual({ date: '2026-06-04', skipped: true });
  });
});

describe('checkDayLogs', () => {
  const good = { date: '2026-06-04', skipped: true };

  it('keeps every usable page by its date', () => {
    expect(checkDayLogs({ '2026-06-04': good })).toEqual({ value: { '2026-06-04': good }, dropped: false });
    expect(checkDayLogs({})).toEqual({ value: {}, dropped: false });
  });

  it('drops only the pages it cannot use', () => {
    const checked = checkDayLogs({ '2026-06-04': good, '2026-06-05': { date: '2026-06-05', mood: ['unicorn'] } });
    expect(checked).toEqual({ value: { '2026-06-04': good }, dropped: true });
  });

  it('drops a page filed under another day than its own', () => {
    expect(checkDayLogs({ '2026-06-05': good })).toEqual({ value: {}, dropped: true });
  });

  it('cannot use anything but pages by date', () => {
    expect(checkDayLogs([good])).toEqual({ value: undefined, dropped: true });
  });
});

describe('checkJournal', () => {
  const good = { date: '2026-06-04', skipped: true };

  it('files a backup’s pages by date', () => {
    expect(checkJournal([good])).toEqual({ value: { '2026-06-04': good }, dropped: false });
  });

  it('drops a second page for the same day, and unusable pages', () => {
    expect(checkJournal([good, { date: '2026-06-04', notes: 'Again' }, { date: 'x' }])).toEqual({
      value: { '2026-06-04': good },
      dropped: true,
    });
  });

  it('cannot use anything but a list', () => {
    expect(checkJournal({ '2026-06-04': good }).value).toBeUndefined();
  });
});

describe('checkLightRainDays', () => {
  it('keeps real days in order, each once', () => {
    expect(checkLightRainDays(['2026-06-05', '2026-06-04'])).toEqual({ value: ['2026-06-04', '2026-06-05'], dropped: false });
  });

  it('drops days that are not real, and repeats', () => {
    expect(checkLightRainDays(['2026-06-04', '2026-06-04', 'x', 3])).toEqual({ value: ['2026-06-04'], dropped: true });
  });

  it('cannot use anything but a list', () => {
    expect(checkLightRainDays('2026-06-04')).toEqual({ value: undefined, dropped: true });
  });
});

describe('checkReminderPrefs', () => {
  const prefs = {
    enabled: { stormComing: true, stormLate: false, stormStillLogged: true, journal: true },
    journalTime: { hour: 20, minute: 30 },
    journalEvery: 3,
    journalSince: '2026-10-01',
  };

  it('keeps prefs as the app writes them', () => {
    expect(checkReminderPrefs(prefs)).toEqual({ value: prefs, dropped: false });
  });

  it('fills what is missing with the defaults (a reminder added later starts off)', () => {
    expect(checkReminderPrefs({ enabled: { journal: true } })).toEqual({
      value: { ...DEFAULT_REMINDER_PREFS, enabled: { ...DEFAULT_REMINDER_PREFS.enabled, journal: true } },
      dropped: false,
    });
  });

  it('puts a bad field back to its default, keeping the rest', () => {
    const checked = checkReminderPrefs({ ...prefs, journalTime: { hour: 3, minute: 0 }, journalEvery: 5, journalSince: 'x' });
    expect(checked.dropped).toBe(true);
    expect(checked.value).toEqual({
      enabled: prefs.enabled,
      journalTime: DEFAULT_REMINDER_PREFS.journalTime,
      journalEvery: DEFAULT_REMINDER_PREFS.journalEvery,
    });
  });

  it('only takes journal times on the half hour within the stepper’s range', () => {
    const timeOf = (hour: number, minute: number) => checkReminderPrefs({ journalTime: { hour, minute } }).value?.journalTime;
    expect(timeOf(23, 30)).toEqual({ hour: 23, minute: 30 });
    expect(timeOf(6, 0)).toEqual({ hour: 6, minute: 0 });
    expect(timeOf(21, 15)).toEqual(DEFAULT_REMINDER_PREFS.journalTime);
    expect(timeOf(5, 30)).toEqual(DEFAULT_REMINDER_PREFS.journalTime);
  });

  it('cannot use anything but prefs', () => {
    expect(checkReminderPrefs('on')).toEqual({ value: undefined, dropped: true });
  });
});

describe('checkRemindersOffered', () => {
  it('keeps answers over none answered', () => {
    expect(checkRemindersOffered({ storm: true })).toEqual({ value: { ...NO_REMINDERS_OFFERED, storm: true }, dropped: false });
  });

  it('drops an answer that is not yes or no', () => {
    expect(checkRemindersOffered({ storm: 'yes', journal: true })).toEqual({
      value: { storm: false, journal: true },
      dropped: true,
    });
  });
});

describe('checkOneOf', () => {
  it('keeps a known value and cannot use any other', () => {
    expect(checkOneOf('calendar', ['list', 'calendar'])).toEqual({ value: 'calendar', dropped: false });
    expect(checkOneOf('grid', ['list', 'calendar'])).toEqual({ value: undefined, dropped: true });
  });
});
