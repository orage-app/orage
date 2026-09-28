import {
  addDays,
  daysBetween,
  formatFullMonthDay,
  formatLongDate,
  formatRelativeDay,
  getMonthWeeks,
  getTodayISO,
  parseISODate,
  toISODate,
  toLocalISODate,
} from '../dateMath';

describe('parseISODate', () => {
  it('parses an ISO date as UTC midnight', () => {
    const date = parseISODate('2026-03-05');
    expect(date.getUTCFullYear()).toBe(2026);
    expect(date.getUTCMonth()).toBe(2); // 0-indexed
    expect(date.getUTCDate()).toBe(5);
  });
});

describe('toISODate', () => {
  it('formats a UTC date back to YYYY-MM-DD', () => {
    expect(toISODate(new Date(Date.UTC(2026, 2, 5)))).toBe('2026-03-05');
  });
});

describe('toLocalISODate', () => {
  it("uses the phone's calendar day, whatever the time zone", () => {
    // 00:30 local is still the previous day in UTC east of Greenwich; the app must say the 28th.
    expect(toLocalISODate(new Date(2026, 8, 28, 0, 30))).toBe('2026-09-28');
    expect(toLocalISODate(new Date(2026, 8, 28, 23, 30))).toBe('2026-09-28');
  });

  it('is what getTodayISO returns for now', () => {
    expect(getTodayISO()).toBe(toLocalISODate(new Date()));
  });
});

describe('daysBetween', () => {
  it('returns 0 for the same date', () => {
    expect(daysBetween('2026-03-05', '2026-03-05')).toBe(0);
  });

  it('counts forward within a month', () => {
    expect(daysBetween('2026-03-01', '2026-03-10')).toBe(9);
  });

  it('counts across a month boundary', () => {
    expect(daysBetween('2026-01-28', '2026-02-02')).toBe(5);
  });

  it('counts across a year boundary', () => {
    expect(daysBetween('2025-12-30', '2026-01-02')).toBe(3);
  });

  it('returns a negative number when the range runs backwards', () => {
    expect(daysBetween('2026-03-10', '2026-03-01')).toBe(-9);
  });
});

describe('addDays', () => {
  it('adds days within a month', () => {
    expect(addDays('2026-03-01', 4)).toBe('2026-03-05');
  });

  it('adds days across a month boundary', () => {
    expect(addDays('2026-01-30', 3)).toBe('2026-02-02');
  });

  it('subtracts days with a negative offset', () => {
    expect(addDays('2026-03-05', -10)).toBe('2026-02-23');
  });

  it('returns the same date for an offset of 0', () => {
    expect(addDays('2026-03-05', 0)).toBe('2026-03-05');
  });
});

describe('formatLongDate', () => {
  it('spells out the weekday, month and day', () => {
    expect(formatLongDate('2025-06-10')).toBe('Tuesday, June 10');
  });
});

describe('formatFullMonthDay', () => {
  it('spells out the month', () => {
    expect(formatFullMonthDay('2025-06-09')).toBe('June 9');
  });
});

describe('formatRelativeDay', () => {
  // 2025-06-10 is a Tuesday.
  it.each([
    ['2025-06-10', 'Today'],
    ['2025-06-11', 'Tomorrow'],
    ['2025-06-12', 'Thursday'],
    ['2025-06-16', 'Monday'],
    ['2025-06-17', 'Tue 17'],
    ['2025-06-19', 'Thu 19'],
  ])('%s → %s', (date, label) => {
    expect(formatRelativeDay(date, '2025-06-10')).toBe(label);
  });
});

describe('getMonthWeeks', () => {
  it('lays a month out in Monday-first weeks', () => {
    // September 2026 starts on a Tuesday and has 30 days.
    const weeks = getMonthWeeks(2026, 9);
    expect(weeks).toHaveLength(5);
    expect(weeks[0]).toEqual([null, '2026-09-01', '2026-09-02', '2026-09-03', '2026-09-04', '2026-09-05', '2026-09-06']);
    expect(weeks[4]).toEqual(['2026-09-28', '2026-09-29', '2026-09-30', null, null, null, null]);
  });

  it('handles a month starting on a Monday and leap Februaries', () => {
    expect(getMonthWeeks(2026, 6)[0][0]).toBe('2026-06-01');
    expect(getMonthWeeks(2028, 2).flat().filter(Boolean)).toHaveLength(29);
  });
});
