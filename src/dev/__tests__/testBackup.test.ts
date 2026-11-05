import fs from 'fs';
import { getCycleDayNumber } from '../../domain/cycleStatus';
import { addDays, getTodayISO } from '../../domain/dateMath';
import { readBackup } from '../../domain/backup';
import { isWrittenPage } from '../../domain/journal';
import { LIGHT_RAIN_PAINTING } from '../../domain/skies';
import { buildTestBackup, JOURNAL_DAYS, STORM_DAY_TODAY } from '../testBackup';

const today = '2026-11-05';

describe('buildTestBackup', () => {
  const file = buildTestBackup(today);
  const read = readBackup(JSON.stringify(file));

  it('restores: the app’s own check takes the whole file', () => {
    expect(read.ok).toBe(true);
  });

  it('has a year of storms and one under way today, no end logged', () => {
    expect(file.history).toHaveLength(12);
    expect(file.history.every((storm) => storm.periodEndDate)).toBe(true);
    expect(file.currentCycle).toEqual({ periodStartDate: addDays(today, -(STORM_DAY_TODAY - 1)) });
    expect(getCycleDayNumber(file.currentCycle!.periodStartDate, today)).toBe(STORM_DAY_TODAY);
  });

  it('has written and rested past pages, none today, light rain under its own sky', () => {
    const dates = file.journal.map((page) => page.date);
    expect(dates.every((date) => date < today && date >= addDays(today, -JOURNAL_DAYS))).toBe(true);
    expect(file.journal.filter(isWrittenPage).length).toBeGreaterThan(JOURNAL_DAYS / 2);
    expect(file.journal.some((page) => page.skipped)).toBe(true);
    expect(file.lightRainDays.length).toBeGreaterThan(0);
    const rainy = file.journal.filter((page) => file.lightRainDays.includes(page.date) && page.sky);
    expect(rainy.every((page) => page.sky!.painting === LIGHT_RAIN_PAINTING)).toBe(true);
  });

  // `npm run test-backup` (scripts/test-backup.js) sets the path: the file, as of the computer's today.
  const out = process.env.TEST_BACKUP_OUT;
  (out ? it : it.skip)('writes the file', () => {
    const made = buildTestBackup(getTodayISO());
    expect(readBackup(JSON.stringify(made)).ok).toBe(true);
    fs.writeFileSync(out!, JSON.stringify(made, null, 2));
  });
});
