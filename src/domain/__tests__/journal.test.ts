import { CycleStatus } from '../cycleStatus';
import {
  buildDayLog,
  buildSkippedLog,
  canOpenJournal,
  getJournalDays,
  getNeighbourJournalDays,
  getSkyChoices,
  MAX_MOODS,
  SKY_CHOICE_COUNT,
  toggleMood,
} from '../journal';

describe('canOpenJournal', () => {
  const today = '2026-06-10';

  it('always opens today', () => {
    expect(canOpenJournal(today, today, false)).toBe(true);
    expect(canOpenJournal(today, today, true)).toBe(true);
  });

  it('opens a past day only if it has a page', () => {
    expect(canOpenJournal('2026-06-09', today, true)).toBe(true);
    expect(canOpenJournal('2026-06-09', today, false)).toBe(false);
  });

  it('never opens a day still to come', () => {
    expect(canOpenJournal('2026-06-11', today, true)).toBe(false);
    expect(canOpenJournal('2026-06-11', today, false)).toBe(false);
  });
});

describe('getJournalDays', () => {
  const today = '2026-06-10';

  it('sorts past pages and ends on today', () => {
    expect(getJournalDays(['2026-06-08', '2026-05-30'], today)).toEqual(['2026-05-30', '2026-06-08', today]);
  });

  it("holds just today when nothing was written before", () => {
    expect(getJournalDays([], today)).toEqual([today]);
  });

  it("doesn't repeat today when today already has a page", () => {
    expect(getJournalDays(['2026-06-01', today], today)).toEqual(['2026-06-01', today]);
  });

  it('drops pages dated after today', () => {
    expect(getJournalDays(['2026-06-12'], today)).toEqual([today]);
  });
});

describe('getNeighbourJournalDays', () => {
  const days = ['2026-05-30', '2026-06-08', '2026-06-10'];

  it('skips the days without a page', () => {
    expect(getNeighbourJournalDays(days, '2026-06-08')).toEqual({ previous: '2026-05-30', next: '2026-06-10' });
  });

  it('has no previous before the first page and no next after today', () => {
    expect(getNeighbourJournalDays(days, '2026-05-30').previous).toBeUndefined();
    expect(getNeighbourJournalDays(days, '2026-06-10').next).toBeUndefined();
  });
});

describe('toggleMood', () => {
  it('adds a mood that is not picked yet', () => {
    expect(toggleMood(['sun'], 'crown')).toEqual(['sun', 'crown']);
  });

  it('removes a mood that is already picked', () => {
    expect(toggleMood(['sun', 'crown'], 'sun')).toEqual(['crown']);
  });

  it(`ignores a new mood once ${MAX_MOODS} are picked`, () => {
    const full = ['sun', 'crown', 'gem', 'flame'];
    expect(toggleMood(full, 'tornado')).toBe(full);
  });

  it('still removes a mood when full', () => {
    expect(toggleMood(['sun', 'crown', 'gem', 'flame'], 'gem')).toEqual(['sun', 'crown', 'flame']);
  });
});

describe('getSkyChoices', () => {
  const stormDay: CycleStatus = { kind: 'period', dayOfPeriod: 1, overdue: false, referenceDay: 1 };
  const lutealDay: CycleStatus = {
    kind: 'cycle',
    phase: 'luteal',
    dayWithinPhase: 3,
    phaseLengthInDays: 12,
    stage: 'early',
    daysUntilExpectedPeriod: 9,
    referenceDay: 19,
  };
  const lateDay: CycleStatus = { kind: 'late', daysLate: 2, referenceDay: 30 };

  it(`offers ${SKY_CHOICE_COUNT} skies, today's first with its own weather`, () => {
    const choices = getSkyChoices(stormDay);
    expect(choices).toHaveLength(SKY_CHOICE_COUNT);
    expect(choices[0]).toEqual({ phase: 'menstrual', referenceDay: 1, weather: 'Heavy storm', isToday: true });
  });

  it('follows with the other phases in cycle order', () => {
    expect(getSkyChoices(stormDay).map((c) => c.phase)).toEqual(['menstrual', 'follicular', 'ovulation', 'luteal']);
    expect(getSkyChoices(lutealDay).map((c) => c.phase)).toEqual(['luteal', 'menstrual', 'follicular', 'ovulation']);
  });

  it('only marks the first sky as today', () => {
    expect(getSkyChoices(lutealDay).filter((c) => c.isToday)).toHaveLength(1);
  });

  it('starts over from the storm when the storm is overdue', () => {
    expect(getSkyChoices(lateDay).map((c) => c.phase)).toEqual(['late', 'menstrual', 'follicular', 'ovulation']);
    expect(getSkyChoices(lateDay)[0].weather).toBe('Overcast');
  });

  it('never repeats a painting', () => {
    const days = getSkyChoices(lutealDay).map((c) => c.referenceDay);
    expect(new Set(days).size).toBe(days.length);
  });
});

describe('buildDayLog', () => {
  const sky = { referenceDay: 2, variant: 0, phase: 'menstrual' as const, weather: 'Storm' };

  it('keeps every filled field, with trimmed notes', () => {
    expect(buildDayLog('2026-06-10', { sky, mood: ['sun'], notes: '  light and ready  ' })).toEqual({
      date: '2026-06-10',
      sky,
      mood: ['sun'],
      notes: 'light and ready',
    });
  });

  it('leaves out empty moods and blank notes', () => {
    expect(buildDayLog('2026-06-10', { sky, mood: [], notes: '   ' })).toEqual({ date: '2026-06-10', sky });
  });

  it(`never saves more than ${MAX_MOODS} moods`, () => {
    const log = buildDayLog('2026-06-10', { mood: ['a', 'b', 'c', 'd', 'e'], notes: '' });
    expect(log.mood).toHaveLength(MAX_MOODS);
  });
});

describe('buildSkippedLog', () => {
  it('records the skip and nothing else', () => {
    expect(buildSkippedLog('2026-06-10')).toEqual({ date: '2026-06-10', skipped: true });
  });
});
