// Dev only (never imported by the app): a backup file full of data, for checking the release
// build on a phone, which can't make past journal pages. Restore it from Settings or Welcome.
// Made by `npm run test-backup`, counted back from the day it's made, with a storm under way.
import { addDays } from '../domain/dateMath';
import { addStorm, CycleLog, editStorm } from '../domain/stormLog';
import { DEFAULT_REMINDER_PREFS, NO_REMINDERS_OFFERED } from '../domain/reminders';
import { buildExport, OrageExport } from '../domain/settings';
import { CycleRecord, CycleSettings } from '../domain/types';
import { buildSampleJournal } from './journalSeed';

// Which file: the full one, or a history set up for one check (DEVICE_CHECKS §8):
// missed: steady cycles with one about twice as long (Your cycles asks "A long stretch between storms")
// varies: varying cycles with one long one (no question: a long one can't be told from a missed log)
// late: steady cycles, the last storm ended and the next one past its range ("running late")
export type TestBackupVariant = 'full' | 'missed' | 'varies' | 'late';
export const TEST_BACKUP_VARIANTS: TestBackupVariant[] = ['full', 'missed', 'varies', 'late'];

// Oldest first: [cycle length, storm length]. The full file: a year of storms, one late (35 days)
// and one long (8).
const PAST_CYCLES: Record<TestBackupVariant, [number, number][]> = {
  full: [
    [28, 5],
    [27, 4],
    [30, 6],
    [26, 5],
    [29, 8],
    [35, 5],
    [28, 4],
    [27, 5],
    [31, 6],
    [28, 5],
    [29, 4],
    [27, 5],
  ],
  missed: [
    [28, 5],
    [27, 4],
    [29, 5],
    [28, 5],
    [56, 5],
    [28, 4],
    [29, 5],
    [27, 5],
    [28, 5],
  ],
  varies: [
    [24, 5],
    [35, 4],
    [29, 5],
    [40, 5],
    [26, 5],
    [57, 4],
    [31, 5],
    [37, 5],
    [25, 5],
  ],
  late: [
    [28, 5],
    [27, 4],
    [29, 5],
    [28, 5],
    [27, 5],
    [29, 4],
    [28, 5],
    [27, 5],
  ],
};
// The cycle under way: its day today, and its storm's length if it has ended.
const CURRENT: Record<TestBackupVariant, { day: number; storm?: number }> = {
  full: { day: 2 },
  missed: { day: 2 },
  varies: { day: 2 },
  late: { day: 40, storm: 5 },
};
export const STORM_DAY_TODAY = CURRENT.full.day; // the full file's storm started yesterday, no end logged
export const JOURNAL_DAYS = 200;
const SETTINGS: CycleSettings = { averageCycleLength: 28, averagePeriodLength: 5 };

// Deterministic, so the same day always makes the same file.
function seeded(seed = 7) {
  return () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
}

export function buildTestBackup(todayISO: string, variant: TestBackupVariant = 'full'): OrageExport {
  const current = CURRENT[variant];
  const currentStart = addDays(todayISO, -(current.day - 1));
  const totalDays = PAST_CYCLES[variant].reduce((sum, [cycle]) => sum + cycle, 0);
  const firstStart = addDays(currentStart, -totalDays);

  // Through the app's own storm rules, as if each storm were logged on its last day.
  let log: CycleLog = { currentCycle: { periodStartDate: firstStart }, history: [] };
  let start = firstStart;
  for (const [cycle, storm] of PAST_CYCLES[variant]) {
    const ended: CycleRecord = { periodStartDate: start, periodEndDate: addDays(start, storm - 1) };
    const index = log.history.length;
    const withEnd = editStorm(log, index, ended, todayISO);
    if (!withEnd.ok) throw new Error(`storm ${start}: ${withEnd.reason}`);
    start = addDays(start, cycle);
    const next = addStorm(withEnd.log, { periodStartDate: start }, todayISO);
    if (!next.ok) throw new Error(`storm ${start}: ${next.reason}`);
    log = next.log;
  }
  if (current.storm) {
    const ended = editStorm(log, log.history.length, { periodStartDate: start, periodEndDate: addDays(start, current.storm - 1) }, todayISO);
    if (!ended.ok) throw new Error(`storm ${start}: ${ended.reason}`);
    log = ended.log;
  }

  // Light rain two days before a few storms (never on a storm day).
  const lightRainDays = log.history.filter((_, i) => i % 4 === 1).map((s) => addDays(s.periodStartDate, -2));
  const pages = buildSampleJournal(SETTINGS, log.currentCycle, log.history, todayISO, seeded(), {
    days: JOURNAL_DAYS,
    lightRainDays,
  });

  return buildExport(
    {
      settings: SETTINGS,
      ...log,
      logsByDate: Object.fromEntries(pages.map((page) => [page.date, page])),
      lightRainDays,
      prefs: { reminders: DEFAULT_REMINDER_PREFS, remindersOffered: NO_REMINDERS_OFFERED, forecastView: 'list' },
    },
    `${todayISO}T08:00:00.000Z`
  );
}
