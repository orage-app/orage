import fs from 'fs';
import { getCycleDayNumber } from '../../domain/cycleStatus';
import { addDays, getTodayISO } from '../../domain/dateMath';
import { readBackup } from '../../domain/backup';
import { isWrittenPage } from '../../domain/journal';
import { LIGHT_RAIN_PAINTING } from '../../domain/skies';
import { getAnswerPrior, getEffectiveAverages } from '../../domain/cycleStats';
import { getNextStorm } from '../../domain/forecast';
import { getMissedLogQuestion } from '../../domain/missedLog';
import { OrageExport } from '../../domain/settings';
import { buildTestBackup, JOURNAL_DAYS, STORM_DAY_TODAY, TEST_BACKUP_VARIANTS } from '../testBackup';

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
});

// The files for one check each (DEVICE_CHECKS §8): what Your cycles and Home show with them.
describe('buildTestBackup variants', () => {
  const question = (file: OrageExport) =>
    getMissedLogQuestion(
      file.history.map((c) => c.periodStartDate),
      file.currentCycle.periodStartDate,
      getAnswerPrior(file.settings),
      []
    );
  const next = (file: OrageExport) =>
    getNextStorm(
      getEffectiveAverages(file.history, file.currentCycle.periodStartDate, file.settings),
      file.currentCycle,
      file.history,
      today
    );

  it.each(TEST_BACKUP_VARIANTS)('%s restores', (variant) => {
    expect(readBackup(JSON.stringify(buildTestBackup(today, variant))).ok).toBe(true);
  });

  it('missed: Your cycles asks about the doubled cycle', () => {
    const file = buildTestBackup(today, 'missed');
    expect(question(file)?.index).toBe(4);
  });

  it('varies: a long cycle among varying ones isn’t asked about', () => {
    expect(question(buildTestBackup(today, 'varies'))).toBeNull();
  });

  it('late: the last storm ended and the next one is late', () => {
    const file = buildTestBackup(today, 'late');
    expect(file.currentCycle.periodEndDate).toBeDefined();
    expect(next(file).late).toBe(true);
    expect(question(file)).toBeNull();
  });

  // `npm run test-backup` (scripts/test-backup.js) sets the path: the files, as of the computer's
  // today; the full one at the path, the others beside it ("-missed", "-varies", "-late").
  const out = process.env.TEST_BACKUP_OUT;
  (out ? it : it.skip)('writes the files', () => {
    for (const variant of TEST_BACKUP_VARIANTS) {
      const made = buildTestBackup(getTodayISO(), variant);
      expect(readBackup(JSON.stringify(made)).ok).toBe(true);
      const path = variant === 'full' ? out! : out!.replace(/(\.json)?$/, `-${variant}.json`);
      fs.writeFileSync(path, JSON.stringify(made, null, 2));
    }
  });
});
