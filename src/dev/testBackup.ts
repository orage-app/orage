// Dev only (never imported by the app): a backup file full of data, for checking the release
// build on a phone, which can't make past journal pages. Restore it from Settings or Welcome.
// Made by `npm run test-backup`, counted back from the day it's made, with a storm under way.
import { addDays } from '../domain/dateMath';
import { addStorm, CycleLog, editStorm } from '../domain/stormLog';
import { DEFAULT_REMINDER_PREFS, NO_REMINDERS_OFFERED } from '../domain/reminders';
import { buildExport, OrageExport } from '../domain/settings';
import { CycleRecord, CycleSettings } from '../domain/types';
import { buildSampleJournal } from './journalSeed';

// Oldest first: [cycle length, storm length]. A year of storms, one late (35 days) and one long (8).
const PAST_CYCLES: [number, number][] = [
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
];
export const STORM_DAY_TODAY = 2; // the storm under way started yesterday, no end logged
export const JOURNAL_DAYS = 200;
const SETTINGS: CycleSettings = { averageCycleLength: 28, averagePeriodLength: 5 };

// Deterministic, so the same day always makes the same file.
function seeded(seed = 7) {
  return () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
}

export function buildTestBackup(todayISO: string): OrageExport {
  const currentStart = addDays(todayISO, -(STORM_DAY_TODAY - 1));
  const totalDays = PAST_CYCLES.reduce((sum, [cycle]) => sum + cycle, 0);
  const firstStart = addDays(currentStart, -totalDays);

  // Through the app's own storm rules, as if each storm were logged on its last day.
  let log: CycleLog = { currentCycle: { periodStartDate: firstStart }, history: [] };
  let start = firstStart;
  for (const [cycle, storm] of PAST_CYCLES) {
    const ended: CycleRecord = { periodStartDate: start, periodEndDate: addDays(start, storm - 1) };
    const index = log.history.length;
    const withEnd = editStorm(log, index, ended, todayISO);
    if (!withEnd.ok) throw new Error(`storm ${start}: ${withEnd.reason}`);
    start = addDays(start, cycle);
    const next = addStorm(withEnd.log, { periodStartDate: start }, todayISO);
    if (!next.ok) throw new Error(`storm ${start}: ${next.reason}`);
    log = next.log;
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
