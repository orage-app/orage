jest.mock('react-native-mmkv', () => {
  const { createMockMMKV } = jest.requireActual('react-native-mmkv/lib/createMMKV/createMockMMKV');
  return { createMMKV: () => createMockMMKV() };
});
jest.mock('expo-file-system', () => ({ File: class {}, Paths: { cache: { list: () => [] } } }));
jest.mock('expo-sharing', () => ({ shareAsync: jest.fn() }));

import { readBackup } from '../../domain/backup';
import { DEFAULT_REMINDER_PREFS, NO_REMINDERS_OFFERED } from '../../domain/reminders';
import { buildExport, ExportSource } from '../../domain/settings';
import { useCycleStore } from '../cycleStore';
import { useLogStore } from '../logStore';
import { usePrefsStore } from '../prefsStore';
import { storage } from '../storage';
import { restoreAllData } from '../userData';

const source: ExportSource = {
  settings: { averageCycleLength: 30, averagePeriodLength: 5 },
  currentCycle: { periodStartDate: '2026-09-20', periodEndDate: '2026-09-24' },
  history: [{ periodStartDate: '2026-08-21', periodEndDate: '2026-08-25' }],
  logsByDate: { '2026-09-21': { date: '2026-09-21', notes: 'From the old phone.' } },
  lightRainDays: ['2026-09-30'],
  prefs: {
    reminders: { ...DEFAULT_REMINDER_PREFS, enabled: { ...DEFAULT_REMINDER_PREFS.enabled, stormComing: true } },
    remindersOffered: { storm: true, journal: false },
    forecastView: 'calendar',
    language: 'fr',
  },
};

function backupOf(text: string) {
  const read = readBackup(text);
  if (!read.ok) throw new Error('refused');
  return read.backup;
}

// What the stores hold, minus their functions.
function snapshot() {
  const { settings, currentCycle, history } = useCycleStore.getState();
  const { logsByDate, lightRainDays } = useLogStore.getState();
  const { reminders, remindersOffered, forecastView, language } = usePrefsStore.getState();
  return { settings, currentCycle, history, logsByDate, lightRainDays, prefs: { reminders, remindersOffered, forecastView, language } };
}

describe('restoreAllData', () => {
  beforeEach(() => {
    // Something already on this phone: a different log, a page, a reminder, a set-aside copy.
    useCycleStore.getState().completeOnboarding({ averageCycleLength: 26, averagePeriodLength: 4 }, { periodStartDate: '2026-10-01' });
    useLogStore.getState().setLog({ date: '2026-10-02', notes: 'On this phone.' });
    usePrefsStore.getState().setReminderEnabled('journal', true, '2026-10-02');
    usePrefsStore.getState().setLanguage('en');
    storage.set('dayLogs.corrupt', '{}');
  });

  it('replaces everything with the backup, in the stores and on disk', () => {
    restoreAllData(backupOf(JSON.stringify(buildExport(source, '2026-10-03T08:00:00.000Z'))));
    expect(snapshot()).toEqual(source);
    const saved = (key: string) => JSON.parse(storage.getString(key)!);
    expect(saved('cycleSettings')).toEqual(source.settings);
    expect(saved('currentCycle')).toEqual(source.currentCycle);
    expect(saved('cycleHistory')).toEqual(source.history);
    expect(saved('dayLogs')).toEqual(source.logsByDate);
    expect(saved('lightRainDays')).toEqual(source.lightRainDays);
    expect(saved('reminders')).toEqual(source.prefs.reminders);
    expect(saved('remindersOffered')).toEqual(source.prefs.remindersOffered);
    expect(saved('forecastView')).toEqual('calendar');
    expect(saved('language')).toEqual('fr');
    expect(storage.contains('dayLogs.corrupt')).toBe(false);
  });

  it('puts the prefs back to their defaults when the backup has none', () => {
    const older = { ...buildExport(source, '2026-10-03T08:00:00.000Z'), prefs: undefined };
    restoreAllData(backupOf(JSON.stringify(older)));
    expect(snapshot().prefs).toEqual({
      reminders: DEFAULT_REMINDER_PREFS,
      remindersOffered: NO_REMINDERS_OFFERED,
      forecastView: 'list',
      language: 'auto',
    });
    expect(storage.contains('reminders')).toBe(false);
    expect(storage.contains('language')).toBe(false);
  });

  it('round-trips: an export of the restored data is the same file', () => {
    restoreAllData(backupOf(JSON.stringify(buildExport(source, '2026-10-03T08:00:00.000Z'))));
    const { settings, currentCycle } = useCycleStore.getState();
    expect(settings).toEqual(source.settings); // restored, so never null here
    expect(currentCycle).toEqual(source.currentCycle);
    expect(buildExport({ ...snapshot(), settings: settings!, currentCycle: currentCycle! }, '2026-10-03T08:00:00.000Z')).toEqual(
      buildExport(source, '2026-10-03T08:00:00.000Z')
    );
  });
});
