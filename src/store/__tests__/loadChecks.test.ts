jest.mock('react-native-mmkv', () => {
  const { createMockMMKV } = jest.requireActual('react-native-mmkv/lib/createMMKV/createMockMMKV');
  return { createMMKV: () => createMockMMKV() };
});

import type { MMKV } from 'react-native-mmkv';
import { FALLBACK_SETTINGS } from '../../domain/dataValidation';
import { DEFAULT_REMINDER_PREFS, NO_REMINDERS_OFFERED } from '../../domain/reminders';

// Each test saves raw values, then loads the stores fresh on them, as at launch.
function launchWith(saved: Record<string, unknown>) {
  let result!: {
    storage: MMKV;
    cycles: typeof import('../cycleStore').useCycleStore;
    logs: typeof import('../logStore').useLogStore;
    prefs: typeof import('../prefsStore').usePrefsStore;
  };
  jest.isolateModules(() => {
    const { storage } = require('../storage');
    for (const [key, value] of Object.entries(saved)) {
      storage.set(key, typeof value === 'string' ? value : JSON.stringify(value));
    }
    result = {
      storage,
      cycles: require('../cycleStore').useCycleStore,
      logs: require('../logStore').useLogStore,
      prefs: require('../prefsStore').usePrefsStore,
    };
  });
  return result;
}

const settings = { averageCycleLength: 30, averagePeriodLength: 5 };
const currentCycle = { periodStartDate: '2026-09-20' };
const history = [{ periodStartDate: '2026-08-21', periodEndDate: '2026-08-25' }];
const page = { date: '2026-09-22', skipped: true };

describe('loading saved data', () => {
  it('loads what the app saved as it is, writing nothing aside', () => {
    const { storage, cycles, logs } = launchWith({
      cycleSettings: settings,
      currentCycle,
      cycleHistory: history,
      dayLogs: { [page.date]: page },
      lightRainDays: ['2026-09-30'],
    });
    expect(cycles.getState()).toMatchObject({ settings, currentCycle, history });
    expect(logs.getState().logsByDate).toEqual({ [page.date]: page });
    expect(logs.getState().lightRainDays).toEqual(['2026-09-30']);
    expect(storage.getAllKeys().filter((key) => key.endsWith('.corrupt'))).toEqual([]);
  });

  it('opens on onboarding with nothing saved', () => {
    const { cycles, logs, prefs } = launchWith({});
    expect(cycles.getState()).toMatchObject({ settings: null, currentCycle: null, history: [] });
    expect(logs.getState()).toMatchObject({ logsByDate: {}, lightRainDays: [] });
    expect(prefs.getState()).toMatchObject({
      forecastView: 'list',
      reminders: DEFAULT_REMINDER_PREFS,
      remindersOffered: NO_REMINDERS_OFFERED,
      language: 'auto',
    });
  });

  it('keeps the language picked in Settings', () => {
    expect(launchWith({ language: JSON.stringify('fr') }).prefs.getState().language).toBe('fr');
  });

  it('drops only the unusable journal page, setting the saved pages aside and saving the rest', () => {
    const bad = { date: '2026-09-23', mood: ['unicorn'] };
    const saved = { [page.date]: page, [bad.date]: bad };
    const { storage, logs } = launchWith({ dayLogs: saved });
    expect(logs.getState().logsByDate).toEqual({ [page.date]: page });
    expect(JSON.parse(storage.getString('dayLogs.corrupt')!)).toEqual(saved);
    expect(JSON.parse(storage.getString('dayLogs')!)).toEqual({ [page.date]: page });
  });

  it('repairs a legacy sky once, without setting anything aside', () => {
    const legacy = { date: '2026-06-02', sky: { referenceDay: 2, variant: 1, phase: 'menstrual', weather: 'Peak storm' } };
    const { storage, logs } = launchWith({ dayLogs: { [legacy.date]: legacy } });
    expect(logs.getState().logsByDate[legacy.date].sky?.painting).toBe('day-02-a');
    expect(JSON.parse(storage.getString('dayLogs')!)[legacy.date].sky.painting).toBe('day-02-a');
    expect(storage.contains('dayLogs.corrupt')).toBe(false);
  });

  it('drops a bad storm from the history and keeps the others', () => {
    const { storage, cycles } = launchWith({
      cycleSettings: settings,
      currentCycle,
      cycleHistory: [...history, { periodStartDate: '2026-02-30' }],
    });
    expect(cycles.getState().history).toEqual(history);
    expect(storage.contains('cycleHistory.corrupt')).toBe(true);
    expect(JSON.parse(storage.getString('cycleHistory')!)).toEqual(history);
  });

  it('repairs a storm log saved before the storm rules', () => {
    const { storage, cycles } = launchWith({
      cycleSettings: settings,
      currentCycle,
      cycleHistory: [...history, { periodStartDate: '2026-09-20', periodEndDate: '2026-09-24' }],
    });
    expect(cycles.getState().currentCycle).toEqual({ periodStartDate: '2026-09-20', periodEndDate: '2026-09-24' });
    expect(cycles.getState().history).toEqual(history);
    expect(storage.contains('cycleHistory.corrupt')).toBe(false);
  });

  it('falls back to onboarding’s settings when the saved ones are lost, keeping the storms', () => {
    const { storage, cycles } = launchWith({ cycleSettings: { averageCycleLength: 'long' }, currentCycle, cycleHistory: history });
    expect(cycles.getState()).toMatchObject({ settings: FALLBACK_SETTINGS, currentCycle, history });
    expect(storage.contains('cycleSettings.corrupt')).toBe(true);
  });

  // Pain test MAJ-3: a currentCycle key too broken to parse must not take the whole history with
  // it; the latest storm left is promoted and both keys keep a .corrupt copy.
  it('promotes the last storm when the current key is unreadable, keeping the history', () => {
    const { cycles, storage } = launchWith({
      settings,
      currentCycle: '{"periodStartDate":"2026-09-2', // power loss mid-write
      cycleHistory: [...history, { periodStartDate: '2026-09-20' }],
    });
    expect(cycles.getState().currentCycle).toEqual({ periodStartDate: '2026-09-20' });
    expect(cycles.getState().history).toEqual(history);
    expect(storage.contains('currentCycle.corrupt')).toBe(true);
    expect(storage.contains('cycleHistory.corrupt')).toBe(true);
    expect(JSON.parse(storage.getString('cycleHistory')!)).toEqual(history);
  });

  it('puts unusable prefs back to their defaults', () => {
    const { prefs } = launchWith({ forecastView: 'grid', reminders: 'on', remindersOffered: { storm: 'maybe' }, language: JSON.stringify('de') });
    expect(prefs.getState()).toMatchObject({
      forecastView: 'list',
      reminders: DEFAULT_REMINDER_PREFS,
      remindersOffered: NO_REMINDERS_OFFERED,
      language: 'auto',
    });
  });
});
