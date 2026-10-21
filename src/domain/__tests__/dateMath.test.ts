import {
  msUntilNextLocalDay,
  monthBounds,
  monthIndex,
  monthOf,
  shiftMonth,
  addDays,
  daysBetween,
  formatFullMonthDay,
  formatLongDate,
  formatRelativeDay,
  getMonthGrid,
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

describe('getMonthGrid', () => {
  it('lays a month out in 6 Monday-first weeks, with the neighbouring months around it', () => {
    // September 2026 starts on a Tuesday and has 30 days.
    const weeks = getMonthGrid(2026, 9);
    expect(weeks).toHaveLength(6);
    expect(weeks[0]).toEqual(['2026-08-31', '2026-09-01', '2026-09-02', '2026-09-03', '2026-09-04', '2026-09-05', '2026-09-06']);
    expect(weeks[5]).toEqual(['2026-10-05', '2026-10-06', '2026-10-07', '2026-10-08', '2026-10-09', '2026-10-10', '2026-10-11']);
  });

  it('handles a month starting on a Monday and leap Februaries', () => {
    expect(getMonthGrid(2026, 6)[0][0]).toBe('2026-06-01');
    expect(getMonthGrid(2028, 2).flat().filter((d) => d.startsWith('2028-02'))).toHaveLength(29);
  });
});

describe('months', () => {
  it('reads the month of a day', () => {
    expect(monthOf('2026-09-29')).toEqual({ year: 2026, month: 9 });
  });

  it('steps across year ends both ways', () => {
    expect(shiftMonth({ year: 2026, month: 12 }, 1)).toEqual({ year: 2027, month: 1 });
    expect(shiftMonth({ year: 2026, month: 1 }, -1)).toEqual({ year: 2025, month: 12 });
    expect(shiftMonth({ year: 2026, month: 9 }, -12)).toEqual({ year: 2025, month: 9 });
  });

  it('orders months by index', () => {
    expect(monthIndex({ year: 2027, month: 1 }) - monthIndex({ year: 2026, month: 12 })).toBe(1);
  });

  it('gives the first and last days, leap Februaries included', () => {
    expect(monthBounds({ year: 2028, month: 2 })).toEqual({ firstISO: '2028-02-01', lastISO: '2028-02-29' });
  });
});

describe('msUntilNextLocalDay', () => {
  it('counts to the next local midnight', () => {
    expect(msUntilNextLocalDay(new Date(2026, 9, 11, 23, 0, 0))).toBe(60 * 60 * 1000);
    expect(msUntilNextLocalDay(new Date(2026, 9, 11, 0, 0, 0))).toBe(24 * 60 * 60 * 1000);
  });

  it('lands on the next local day', () => {
    const now = new Date(2026, 11, 31, 22, 30, 15);
    expect(toLocalISODate(new Date(now.getTime() + msUntilNextLocalDay(now)))).toBe('2027-01-01');
  });
});

describe('day counting', () => {
  // dayNumber does the calendar in integer maths; Date.UTC is the reference.
  const utc = (iso: string) => {
    const [y, m, d] = iso.split('-').map(Number);
    return Date.UTC(y, m - 1, d);
  };

  it('agrees with Date.UTC on every day from 1900 to 2200', () => {
    const wrong: string[] = [];
    for (let t = Date.UTC(1900, 0, 1); t < Date.UTC(2200, 0, 1); t += 86400000) {
      const iso = new Date(t).toISOString().slice(0, 10);
      if (parseISODate(iso).getTime() !== t) wrong.push(iso);
    }
    expect(wrong).toEqual([]);
  });

  it('runs a day past the month on into the next, like Date.UTC', () => {
    for (const iso of ['2026-02-29', '2024-02-30', '2026-04-31', '2026-13-01', '2026-00-10', '2026-12-32', '1900-02-29']) {
      expect(parseISODate(iso).getTime()).toBe(utc(iso));
    }
    expect(addDays('2026-02-29', 0)).toBe('2026-03-01');
  });
});
