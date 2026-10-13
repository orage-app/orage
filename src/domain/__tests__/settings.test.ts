import { DEFAULT_REMINDER_PREFS } from '../reminders';
import { buildExport, clampDate, clampLength, getExportFileName, isExportFileName, stepLength, withLength, learnedNote } from '../settings';

describe('clampLength', () => {
  it('keeps values inside the storm limits', () => {
    expect(clampLength('storm', 0)).toBe(1);
    expect(clampLength('storm', 5)).toBe(5);
    expect(clampLength('storm', 14)).toBe(10);
  });

  it('keeps values inside the cycle limits', () => {
    expect(clampLength('cycle', 10)).toBe(18);
    expect(clampLength('cycle', 28)).toBe(28);
    expect(clampLength('cycle', 120)).toBe(120); // long cycles welcome
    expect(clampLength('cycle', 400)).toBe(180);
  });
});

describe('clampDate', () => {
  const bounds = { min: '2026-08-17', max: '2026-09-26' };

  it('clamps to either end', () => {
    expect(clampDate('2026-08-01', bounds)).toBe('2026-08-17');
    expect(clampDate('2026-10-01', bounds)).toBe('2026-09-26');
    expect(clampDate('2026-09-01', bounds)).toBe('2026-09-01');
  });

  it('has no lower limit without a min', () => {
    expect(clampDate('2020-01-01', { max: '2026-09-26' })).toBe('2020-01-01');
  });
});

describe('buildExport', () => {
  const prefs = {
    reminders: { ...DEFAULT_REMINDER_PREFS, enabled: { ...DEFAULT_REMINDER_PREFS.enabled, journal: true } },
    remindersOffered: { storm: true, journal: false },
    forecastView: 'calendar' as const,
  };
  const data = buildExport(
    {
      settings: { averageCycleLength: 28, averagePeriodLength: 5 },
      currentCycle: { periodStartDate: '2026-09-10' },
      history: [{ periodStartDate: '2026-08-12', periodEndDate: '2026-08-16' }],
      logsByDate: { '2026-09-25': { date: '2026-09-25', notes: 'b' }, '2026-09-20': { date: '2026-09-20', skipped: true } },
      lightRainDays: ['2026-09-22'],
      prefs,
    },
    '2026-09-26T08:00:00.000Z'
  );

  it('bundles everything with the journal sorted by date', () => {
    expect(data.app).toBe('orage');
    expect(data.formatVersion).toBe(1);
    expect(data.exportedAt).toBe('2026-09-26T08:00:00.000Z');
    expect(data.journal.map((log) => log.date)).toEqual(['2026-09-20', '2026-09-25']);
    expect(data.history).toHaveLength(1);
    expect(data.lightRainDays).toEqual(['2026-09-22']);
  });

  it('keeps the reminder choices and the Forecast view (review N11)', () => {
    expect(data.prefs).toEqual(prefs);
  });
});

describe('export file names', () => {
  it('names the export by day, and recognises its own files only', () => {
    expect(getExportFileName('2026-10-11')).toBe('orage-export-2026-10-11.json');
    expect(isExportFileName(getExportFileName('2026-10-11'))).toBe(true);
    expect(isExportFileName('orage-export-2026-10-11.json.tmp')).toBe(false);
    expect(isExportFileName('fonts-cache.json')).toBe(false);
  });
});

describe('stepLength', () => {
  it('moves a storm a day at a time', () => {
    expect(stepLength('storm', 5, 1)).toBe(6);
    expect(stepLength('storm', 1, -1)).toBe(1);
  });

  it('moves a cycle a day at a time up to 45, then by 5, then by 10 from 90', () => {
    const up: number[] = [44];
    while (up[up.length - 1] < 180) up.push(stepLength('cycle', up[up.length - 1], 1));
    expect(up).toEqual([44, 45, 50, 55, 60, 65, 70, 75, 80, 85, 90, 100, 110, 120, 130, 140, 150, 160, 170, 180]);
  });

  it('comes back down the same steps', () => {
    const down: number[] = [180];
    while (down[down.length - 1] > 44) down.push(stepLength('cycle', down[down.length - 1], -1));
    expect(down).toEqual([180, 170, 160, 150, 140, 130, 120, 110, 100, 90, 85, 80, 75, 70, 65, 60, 55, 50, 45, 44]);
  });

  it('lands an odd value on a whole step', () => {
    expect(stepLength('cycle', 47, 1)).toBe(50);
    expect(stepLength('cycle', 47, -1)).toBe(45);
    expect(stepLength('cycle', 93, -1)).toBe(90);
  });

  it('stays within bounds', () => {
    expect(stepLength('cycle', 180, 1)).toBe(180);
    expect(stepLength('cycle', 18, -1)).toBe(18);
  });
});

describe('withLength', () => {
  it('sets a length, and a cycle length replaces "It varies a lot"', () => {
    const varies = { averageCycleLength: 29, averagePeriodLength: 5, cycleVaries: true };
    expect(withLength(varies, 'cycle', 30)).toEqual({ averageCycleLength: 30, averagePeriodLength: 5 });
    expect(withLength(varies, 'storm', 6)).toEqual({ ...varies, averagePeriodLength: 6 });
  });
});

describe('learnedNote', () => {
  it('counts the storms a length was learned from, with one storm in the singular', () => {
    expect(learnedNote(1)).toBe('Learned from your last storm');
    expect(learnedNote(3)).toBe('Learned from your last 3 storms');
  });
});
