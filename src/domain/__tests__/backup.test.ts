import { BACKUP_PROBLEM_COPY, backupHasReminders, describeBackup, getRestoreCopy, readBackup } from '../backup';
import { CLINICAL_WORDS } from '../clinicalWords';
import { DEFAULT_REMINDER_PREFS } from '../reminders';
import { buildExport, ExportSource } from '../settings';

const source: ExportSource = {
  settings: { averageCycleLength: 30, averagePeriodLength: 5, keptLongCycles: ['2026-06-01'] },
  currentCycle: { periodStartDate: '2026-09-20' },
  history: [
    { periodStartDate: '2026-07-22', periodEndDate: '2026-07-26' },
    { periodStartDate: '2026-08-21', periodEndDate: '2026-08-25' },
  ],
  logsByDate: {
    '2026-09-21': { date: '2026-09-21', sky: { painting: 'day-02-a', phase: 'menstrual', weather: 'Heavy storm' }, mood: ['sofa'] },
    '2026-09-22': { date: '2026-09-22', skipped: true },
    '2026-09-23': { date: '2026-09-23', notes: 'Clearer today.' },
  },
  lightRainDays: ['2026-09-30'],
  prefs: {
    reminders: { ...DEFAULT_REMINDER_PREFS, enabled: { ...DEFAULT_REMINDER_PREFS.enabled, journal: true }, journalSince: '2026-09-01' },
    remindersOffered: { storm: true, journal: true },
    forecastView: 'calendar',
  },
};
const exportedAt = '2026-10-03T08:00:00.000Z';
const file = (changes: Record<string, unknown> = {}) => JSON.stringify({ ...buildExport(source, exportedAt), ...changes });

describe('readBackup', () => {
  it('reads back everything an export holds', () => {
    const read = readBackup(file());
    expect(read).toEqual({
      ok: true,
      backup: {
        exportedAt,
        settings: source.settings,
        currentCycle: source.currentCycle,
        history: source.history,
        logsByDate: source.logsByDate,
        lightRainDays: source.lightRainDays,
        prefs: source.prefs,
      },
    });
  });

  it('reads the language picked in Settings, and a file from before it was kept', () => {
    const read = readBackup(file({ prefs: { ...source.prefs, language: 'fr' } }));
    expect(read.ok && read.backup.prefs?.language).toBe('fr');
    const older = readBackup(file());
    expect(older.ok && older.backup.prefs && 'language' in older.backup.prefs).toBe(false);
  });

  it('reads an export made before the prefs and light rain were kept', () => {
    const older = JSON.parse(file());
    delete older.prefs;
    delete older.lightRainDays;
    const read = readBackup(JSON.stringify(older));
    expect(read.ok && read.backup.prefs).toBeUndefined();
    expect(read.ok && read.backup.lightRainDays).toEqual([]);
  });

  it('brings an old export back in today’s shape (legacy skies, old storm logs)', () => {
    const legacySky = { date: '2026-06-02', sky: { referenceDay: 2, variant: 1, phase: 'menstrual', weather: 'Peak storm' } };
    const read = readBackup(
      file({
        journal: [legacySky],
        history: [...source.history, { periodStartDate: '2026-09-20' }],
      })
    );
    if (!read.ok) throw new Error('refused');
    expect(read.backup.logsByDate['2026-06-02'].sky?.painting).toBe('day-02-a');
    expect(read.backup.history).toEqual(source.history);
  });

  it('asks for an update when the file comes from a newer Orage', () => {
    expect(readBackup(file({ formatVersion: 2 }))).toEqual({ ok: false, problem: 'newer' });
  });

  it.each([
    ['not JSON', '{"app":"orage",'],
    ['not an object', '[]'],
    ['another app', file({ app: 'other' })],
    ['no format', file({ formatVersion: undefined })],
    ['an unknown older format', file({ formatVersion: 0 })],
    ['no export date', file({ exportedAt: 'yesterday' })],
    ['no settings', file({ settings: null })],
    ['no storm', file({ currentCycle: null })],
    ['a bad storm', file({ history: [{ periodStartDate: '2026-02-30' }] })],
    ['a bad page', file({ journal: [{ date: '2026-09-21', mood: ['unicorn'] }] })],
    ['two pages for one day', file({ journal: [{ date: '2026-09-21', skipped: true }, { date: '2026-09-21', notes: 'x' }] })],
    ['no journal', file({ journal: undefined })],
    ['a bad light rain day', file({ lightRainDays: ['soon'] })],
    ['bad prefs', file({ prefs: { ...source.prefs, forecastView: 'grid' } })],
    ['a bad reminder', file({ prefs: { ...source.prefs, reminders: { journalEvery: 5 } } })],
    ['a language Orage doesn’t speak', file({ prefs: { ...source.prefs, language: 'de' } })],
  ])('refuses a file with %s, as damaged', (_, text) => {
    expect(readBackup(text)).toEqual({ ok: false, problem: 'damaged' });
  });

  it('speaks in weather words only', () => {
    for (const copy of Object.values(BACKUP_PROBLEM_COPY)) expect(copy).not.toMatch(CLINICAL_WORDS);
  });
});

describe('describeBackup', () => {
  const backupOf = (changes: Record<string, unknown> = {}) => {
    const read = readBackup(file(changes));
    if (!read.ok) throw new Error('refused');
    return read.backup;
  };

  it('counts the storms and the written pages, with the day it was saved', () => {
    expect(describeBackup(backupOf(), '2026-10-12')).toBe('3 storms and 2 journal pages, saved Oct 3');
  });

  it('says one storm, one page, or no pages', () => {
    expect(describeBackup(backupOf({ history: [], journal: [{ date: '2026-09-23', notes: 'x' }] }), '2026-10-12')).toBe(
      '1 storm and 1 journal page, saved Oct 3'
    );
    expect(describeBackup(backupOf({ journal: [{ date: '2026-09-22', skipped: true }] }), '2026-10-12')).toBe(
      '3 storms and no journal pages, saved Oct 3'
    );
  });

  it('adds the year when the file is from another one', () => {
    expect(describeBackup(backupOf(), '2027-01-05')).toBe('3 storms and 2 journal pages, saved Oct 3, 2026');
  });

  it('speaks in weather words only', () => {
    expect(describeBackup(backupOf(), '2026-10-12')).not.toMatch(CLINICAL_WORDS);
  });
});

describe('getRestoreCopy', () => {
  const read = readBackup(file());
  if (!read.ok) throw new Error('refused');
  const offer = { kind: 'confirm' as const, backup: read.backup };

  it('says what the file holds, and that it replaces what this phone has (Settings)', () => {
    expect(getRestoreCopy(offer, true, '2026-10-12')).toEqual({
      title: 'Restore this backup?',
      body: '3 storms and 2 journal pages, saved Oct 3. It replaces everything Orage holds on this phone now. This can’t be undone.',
      confirm: 'Replace my data',
      dismiss: 'Keep my data',
    });
  });

  it('only says what the file holds at onboarding (nothing to replace)', () => {
    expect(getRestoreCopy(offer, false, '2026-10-12')).toEqual({
      title: 'Restore this backup?',
      body: '3 storms and 2 journal pages, saved Oct 3.',
      confirm: 'Restore my data',
      dismiss: 'Cancel',
    });
  });

  it('explains a file it can’t use and offers another pick', () => {
    for (const problem of ['damaged', 'newer'] as const) {
      const copy = getRestoreCopy({ kind: 'problem', problem }, true, '2026-10-12');
      expect(copy).toEqual({
        title: 'This file can’t be restored',
        body: BACKUP_PROBLEM_COPY[problem],
        confirm: 'Choose another file',
        dismiss: 'Close',
      });
    }
  });

  it('speaks in weather words only', () => {
    const copies = [getRestoreCopy(offer, true, '2026-10-12'), getRestoreCopy(offer, false, '2026-10-12')];
    for (const copy of copies) for (const text of Object.values(copy)) expect(text).not.toMatch(CLINICAL_WORDS);
  });
});

describe('backupHasReminders', () => {
  const backupWith = (changes: Record<string, unknown>) => {
    const read = readBackup(file(changes));
    if (!read.ok) throw new Error('refused');
    return read.backup;
  };

  it('is true when the backup switches a reminder on', () => {
    expect(backupHasReminders(backupWith({}))).toBe(true);
  });

  it('is false with every reminder off, or no prefs at all', () => {
    expect(backupHasReminders(backupWith({ prefs: { ...source.prefs, reminders: DEFAULT_REMINDER_PREFS } }))).toBe(false);
    expect(backupHasReminders(backupWith({ prefs: undefined }))).toBe(false);
  });
});
