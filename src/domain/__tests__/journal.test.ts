import { glyphs } from '../../components/icons/glyphs.generated';
import { MOOD_ICONS, SEASON_MOOD_COUNT, SEASON_MOODS } from '../../content/moodIcons';
import { CycleStatus } from '../cycleStatus';
import {
  buildDayLog,
  buildSkippedLog,
  canOpenJournal,
  getJournalDays,
  getMoodChoices,
  getNeighbourJournalDays,
  getSkyChoices,
  MAX_MOODS,
  replaceMood,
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

describe('moods', () => {
  const ids = MOOD_ICONS.map((m) => m.id);

  it('draws every mood with its own icon', () => {
    for (const id of ids) expect(glyphs).toHaveProperty(`mood-${id}`);
  });

  it('offers a full set of known, distinct moods in each season, and every mood somewhere', () => {
    for (const set of Object.values(SEASON_MOODS)) {
      expect(set).toHaveLength(SEASON_MOOD_COUNT);
      expect(new Set(set).size).toBe(set.length);
      for (const id of set) expect(ids).toContain(id);
    }
    const offered = new Set(Object.values(SEASON_MOODS).flat());
    for (const id of ids) expect(offered).toContain(id);
  });

  it("follows the picked sky's season, and adds the rest on request", () => {
    expect(getMoodChoices('menstrual', false)).toEqual(SEASON_MOODS.winter);
    expect(getMoodChoices('ovulation', false)).toEqual(SEASON_MOODS.summer);
    expect(getMoodChoices('late', false)).toEqual(SEASON_MOODS.autumn);
    const all = getMoodChoices('follicular', true);
    expect(all.slice(0, SEASON_MOOD_COUNT)).toEqual(SEASON_MOODS.spring);
    expect([...all].sort()).toEqual([...ids].sort());
  });
});

describe('replaceMood', () => {
  const full = ['sun', 'cake', 'moon', 'heart'];

  it('swaps the mood in that slot and keeps the others in order', () => {
    expect(replaceMood(full, 1, 'sofa')).toEqual(['sun', 'sofa', 'moon', 'heart']);
  });

  it('ignores a mood already picked or a slot that is not there', () => {
    expect(replaceMood(full, 0, 'moon')).toBe(full);
    expect(replaceMood(full, 4, 'sofa')).toBe(full);
    expect(replaceMood(full, -1, 'sofa')).toBe(full);
  });
});
