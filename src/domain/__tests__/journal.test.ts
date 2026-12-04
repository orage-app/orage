import { PAINTING_WEATHER } from '../../content/skies';
import { getPaintingForDate } from '../skies';
import { glyphs } from '../../components/icons/glyphs.generated';
import { MOOD_ICONS, SEASON_MOOD_COUNT, SEASON_MOODS } from '../../content/moodIcons';
import { CycleStatus } from '../cycleStatus';
import {
  getJournalOpenDate,
  hasDraft,
  hasUnsavedDraft,
  buildDayLog,
  buildSkippedLog,
  canOpenJournal,
  getJournalDays,
  getMoodChoices,
  getPagePrompts,
  getNeighbourJournalDays,
  getSkyChoices,
  isWrittenPage,
  getJournalConfirmCopy,
  getPageRequest,
  backAsksFirst,
  canEditPage,
  draftChangesPage,
  draftFromPage,
  withSavedSky,
  JOURNAL_STEPS,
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

const TODAY = '2026-06-10';
const todayOf = (status: CycleStatus) => getPaintingForDate(TODAY, status.referenceDay);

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

  it(`offers ${SKY_CHOICE_COUNT} skies, today's first: the painting Home shows, with its word`, () => {
    const painting = getPaintingForDate(TODAY, 1);
    const choices = getSkyChoices(stormDay, painting);
    expect(choices).toHaveLength(SKY_CHOICE_COUNT);
    expect(choices[0]).toEqual({ painting, phase: 'menstrual', weather: PAINTING_WEATHER[painting].label, isToday: true });
  });

  it('follows with the other phases in cycle order', () => {
    expect(getSkyChoices(stormDay, todayOf(stormDay)).map((c) => c.phase)).toEqual(['menstrual', 'follicular', 'ovulation', 'luteal']);
    expect(getSkyChoices(lutealDay, todayOf(lutealDay)).map((c) => c.phase)).toEqual(['luteal', 'menstrual', 'follicular', 'ovulation']);
  });

  it('only marks the first sky as today', () => {
    expect(getSkyChoices(lutealDay, todayOf(lutealDay)).filter((c) => c.isToday)).toHaveLength(1);
  });

  it('starts over from the storm when the storm is overdue', () => {
    expect(getSkyChoices(lateDay, todayOf(lateDay)).map((c) => c.phase)).toEqual(['late', 'menstrual', 'follicular', 'ovulation']);
  });

  it('never repeats a painting', () => {
    for (const status of [stormDay, lutealDay, lateDay]) {
      const paintings = getSkyChoices(status, todayOf(status)).map((c) => c.painting);
      expect(new Set(paintings).size).toBe(paintings.length);
    }
  });
});

describe('buildDayLog', () => {
  const sky = { painting: 'day-02-a' as const, phase: 'menstrual' as const, weather: 'Peak storm' };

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

describe('isWrittenPage', () => {
  it('counts a saved page, even an empty one, but not a rested day or no page', () => {
    expect(isWrittenPage(buildDayLog('2026-06-10', { sky: undefined, mood: ['joyful'], notes: '' }))).toBe(true);
    expect(isWrittenPage({ date: '2026-06-10' })).toBe(true);
    expect(isWrittenPage(buildSkippedLog('2026-06-10'))).toBe(false);
    expect(isWrittenPage(undefined)).toBe(false);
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

describe('getJournalOpenDate', () => {
  const today = '2026-10-11';
  const logs = { '2026-10-05': { date: '2026-10-05', skipped: true } };

  it('opens a page that can open', () => {
    expect(getJournalOpenDate('2026-10-05', today, logs)).toBe('2026-10-05');
    expect(getJournalOpenDate(today, today, logs)).toBe(today);
  });

  it('falls back to today for no date, a day with no page or a future day', () => {
    expect(getJournalOpenDate(undefined, today, logs)).toBe(today);
    expect(getJournalOpenDate('2026-10-06', today, logs)).toBe(today);
    expect(getJournalOpenDate('2026-10-12', today, logs)).toBe(today);
  });
});

describe('hasUnsavedDraft', () => {
  const today = '2026-10-11';
  const empty = { mood: [], notes: '' };
  const withMood = { mood: ['calm'], notes: '' };

  it('counts a sky, a mood or notes (not blank ones) as a draft', () => {
    expect(hasDraft(empty)).toBe(false);
    expect(hasDraft({ mood: [], notes: '   ' })).toBe(false);
    expect(hasDraft(withMood)).toBe(true);
  });

  it("keeps today's draft unsaved whichever page is shown, until today's page is saved", () => {
    expect(hasUnsavedDraft(withMood, today, {})).toBe(true);
    expect(hasUnsavedDraft(withMood, today, { [today]: { date: today, mood: ['calm'] } })).toBe(false);
  });

  it('has nothing unsaved before anything was written', () => {
    expect(hasUnsavedDraft(empty, undefined, {})).toBe(false);
    expect(hasUnsavedDraft(empty, today, {})).toBe(false);
  });
});

describe('getPagePrompts', () => {
  it("asks about today on today's page", () => {
    expect(getPagePrompts('2026-06-10', '2026-06-10')).toEqual({
      mood: 'How do you feel today?',
      note: 'Write something about today:',
    });
  });

  it('looks back on a past page, without "today"', () => {
    const prompts = getPagePrompts('2026-05-20', '2026-06-10');
    expect(prompts).toEqual({ mood: 'How you felt', note: 'What you wrote' });
    expect(Object.values(prompts).join(' ')).not.toMatch(/today/i);
  });
});

describe('backAsksFirst', () => {
  const empty = { mood: [], notes: '' };
  const withSky = { sky: { painting: 'day-01-b' } as never, mood: [], notes: '' };

  it('asks before Back returns to the opening page with something picked (it would hide the draft)', () => {
    expect(backAsksFirst('sky', withSky)).toBe(true);
    expect(backAsksFirst('sky', { mood: [], notes: ' a note ' })).toBe(true);
  });

  it('goes straight back with nothing picked, and between the later steps', () => {
    expect(backAsksFirst('sky', empty)).toBe(false);
    for (const step of JOURNAL_STEPS.filter((s) => s !== 'sky' && s !== 'intro')) {
      expect(backAsksFirst(step, withSky)).toBe(false);
    }
  });
});

describe('getJournalConfirmCopy', () => {
  it('Back from the first step asks to leave the page, cancel keeps writing', () => {
    expect(getJournalConfirmCopy('back')).toEqual({
      message: 'Leave today’s page without saving?',
      confirmLabel: 'Leave',
      cancelLabel: 'Keep writing',
    });
  });

  it('leaving keeps the writer on the page with "Keep writing", not a backwards "Not yet"', () => {
    expect(getJournalConfirmCopy('leave')).toEqual({
      message: 'Close without saving today’s page?',
      confirmLabel: 'Close',
      cancelLabel: 'Keep writing',
    });
  });

  it('letting the page rest can still be put off', () => {
    expect(getJournalConfirmCopy('skip').cancelLabel).toBe('Not yet');
  });
});

// A journal reminder tapped while the journal is open (TEST_FINDINGS E41).
describe('getPageRequest', () => {
  const yesterday = '2026-06-09';
  const today = '2026-06-10';
  const empty = { mood: [], notes: '' };
  const written = { mood: ['calm'], notes: '' };
  const pages = { '2026-06-01': { date: '2026-06-01', mood: ['calm'] } };

  it('turns to today from a past page, with nothing to lose', () => {
    expect(getPageRequest(today, '2026-06-01', empty, undefined, today, pages)).toEqual({ kind: 'turn', date: today });
  });

  it('turns from yesterday’s blank page once the clock is on the new day', () => {
    expect(getPageRequest(today, yesterday, empty, undefined, today, {})).toEqual({ kind: 'turn', date: today });
  });

  it('asks before leaving yesterday’s unsaved draft for today', () => {
    expect(getPageRequest(today, yesterday, written, yesterday, today, {})).toEqual({ kind: 'ask', date: today });
  });

  it('stays on the page asked for, draft and all', () => {
    expect(getPageRequest(today, today, written, today, today, {})).toEqual({ kind: 'stay' });
  });

  it('a saved draft is nothing to lose', () => {
    const saved = { [yesterday]: { date: yesterday, mood: ['calm'] } };
    expect(getPageRequest(today, yesterday, written, yesterday, today, saved)).toEqual({ kind: 'turn', date: today });
  });

  it('a day still to come, or a past day with no page, opens today', () => {
    expect(getPageRequest('2026-06-11', yesterday, empty, undefined, today, {})).toEqual({ kind: 'turn', date: today });
    expect(getPageRequest('2026-06-05', today, empty, undefined, today, {})).toEqual({ kind: 'stay' });
  });

  it('names the draft’s day: "yesterday" after a night, else its date', () => {
    expect(getJournalConfirmCopy('turn', { date: yesterday, todayISO: today })).toEqual({
      message: 'Leave yesterday’s page without saving?',
      confirmLabel: 'Leave',
      cancelLabel: 'Keep writing',
    });
    expect(getJournalConfirmCopy('turn', { date: '2026-06-07', todayISO: today }).message).toBe(
      'Leave your June 7 page without saving?'
    );
  });
});

// Tester T14: today's saved page can be changed until the day ends; past pages stay locked.
describe('changing today’s page', () => {
  const today = '2026-12-03';
  const sky = { painting: 'day-02-a', phase: 'menstrual', weather: 'Storm' } as never;
  const otherSky = { painting: 'day-15-a', phase: 'ovulation', weather: 'Sunny' } as never;
  const written = { date: today, sky, mood: ['calm', 'sofa'], notes: 'A slow day.' };
  const rested = buildSkippedLog(today);

  it('only today’s saved page can be changed', () => {
    expect(canEditPage(today, today, written)).toBe(true);
    expect(canEditPage(today, today, rested)).toBe(true);
    expect(canEditPage(today, today, undefined)).toBe(false);
    expect(canEditPage('2026-12-02', today, { ...written, date: '2026-12-02' })).toBe(false);
  });

  it('opens a written page filled with what’s saved, a rested one empty', () => {
    expect(draftFromPage(written)).toEqual({ sky, mood: ['calm', 'sofa'], notes: 'A slow day.' });
    expect(draftFromPage({ date: today, sky })).toEqual({ sky, mood: [], notes: '' });
    expect(draftFromPage(rested)).toEqual({ mood: [], notes: '' });
  });

  it('counts a change only when saving would change the page', () => {
    const draft = draftFromPage(written);
    expect(draftChangesPage(draft, today, written)).toBe(false);
    expect(draftChangesPage({ ...draft, notes: 'A slow day.  ' }, today, written)).toBe(false);
    expect(draftChangesPage({ ...draft, notes: 'Better now.' }, today, written)).toBe(true);
    expect(draftChangesPage({ ...draft, mood: ['calm'] }, today, written)).toBe(true);
    expect(draftChangesPage({ ...draft, sky: otherSky }, today, written)).toBe(true);
    // A rested page changes once anything is picked.
    expect(draftChangesPage({ mood: [], notes: '' }, today, rested)).toBe(false);
    expect(draftChangesPage({ sky, mood: [], notes: '' }, today, rested)).toBe(true);
  });

  it('keeps unsaved changes unsaved, and nothing unsaved once they match the page', () => {
    const draft = { ...draftFromPage(written), notes: 'Better now.' };
    expect(hasUnsavedDraft(draft, today, { [today]: written })).toBe(true);
    expect(hasUnsavedDraft(draft, today, { [today]: buildDayLog(today, draft) })).toBe(false);
    expect(hasUnsavedDraft(draftFromPage(written), today, { [today]: written })).toBe(false);
  });

  it('Back from the sky step asks only once something changed', () => {
    expect(backAsksFirst('sky', draftFromPage(written), written)).toBe(false);
    expect(backAsksFirst('sky', { ...draftFromPage(written), sky: otherSky }, written)).toBe(true);
    expect(backAsksFirst('mood', { ...draftFromPage(written), sky: otherSky }, written)).toBe(false);
  });

  it('keeps the saved sky on offer, as a fifth card when today’s cards no longer hold it', () => {
    const cards = [
      { ...(sky as object), isToday: true },
      { painting: 'day-13-a', phase: 'follicular', weather: 'x', isToday: false },
    ] as never[];
    expect(withSavedSky(cards, sky)).toBe(cards);
    expect(withSavedSky(cards, undefined)).toBe(cards);
    const more = withSavedSky(cards, otherSky);
    expect(more).toHaveLength(3);
    expect(more.at(-1)).toEqual({ ...(otherSky as object), isToday: false });
  });

  it('speaks of the changes when leaving them', () => {
    expect(getJournalConfirmCopy('back', undefined, true).message).toBe('Leave without saving your changes?');
    expect(getJournalConfirmCopy('leave', undefined, true).message).toBe('Close without saving your changes?');
    expect(getJournalConfirmCopy('back').message).toBe('Leave today’s page without saving?');
  });
});
