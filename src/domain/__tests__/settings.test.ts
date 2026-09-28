import { buildExport, clampDate, clampLength, getStormStartBounds } from '../settings';

describe('clampLength', () => {
  it('keeps values inside the storm limits', () => {
    expect(clampLength('storm', 0)).toBe(1);
    expect(clampLength('storm', 5)).toBe(5);
    expect(clampLength('storm', 14)).toBe(10);
  });

  it('keeps values inside the cycle limits', () => {
    expect(clampLength('cycle', 10)).toBe(18);
    expect(clampLength('cycle', 28)).toBe(28);
    expect(clampLength('cycle', 90)).toBe(60);
  });
});

describe('getStormStartBounds', () => {
  it('stops at today with no history and no end date', () => {
    expect(getStormStartBounds({ periodStartDate: '2026-09-20' }, [], '2026-09-26')).toEqual({ max: '2026-09-26' });
  });

  it('stops at the day the storm cleared', () => {
    const bounds = getStormStartBounds({ periodStartDate: '2026-09-10', periodEndDate: '2026-09-14' }, [], '2026-09-26');
    expect(bounds.max).toBe('2026-09-14');
  });

  it('stays after the previous storm ended', () => {
    const history = [{ periodStartDate: '2026-08-12', periodEndDate: '2026-08-16' }];
    expect(getStormStartBounds({ periodStartDate: '2026-09-10' }, history, '2026-09-26').min).toBe('2026-08-17');
  });

  it('stays after the previous start when its end was never confirmed', () => {
    const history = [{ periodStartDate: '2026-08-12' }];
    expect(getStormStartBounds({ periodStartDate: '2026-09-10' }, history, '2026-09-26').min).toBe('2026-08-13');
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
  it('bundles everything with the journal sorted by date', () => {
    const data = buildExport(
      { averageCycleLength: 28, averagePeriodLength: 5 },
      { periodStartDate: '2026-09-10' },
      [{ periodStartDate: '2026-08-12', periodEndDate: '2026-08-16' }],
      { '2026-09-25': { date: '2026-09-25', notes: 'b' }, '2026-09-20': { date: '2026-09-20', skipped: true } },
      '2026-09-26T08:00:00.000Z',
      ['2026-09-22']
    );
    expect(data.app).toBe('orage');
    expect(data.formatVersion).toBe(1);
    expect(data.exportedAt).toBe('2026-09-26T08:00:00.000Z');
    expect(data.journal.map((log) => log.date)).toEqual(['2026-09-20', '2026-09-25']);
    expect(data.history).toHaveLength(1);
    expect(data.lightRainDays).toEqual(['2026-09-22']);
  });
});
