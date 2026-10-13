import { CLINICAL_WORDS } from '../clinicalWords';
import { addDays } from '../dateMath';
import { NextStorm } from '../forecast';
import { getStormBanner, getStormDayBanner, rangeWords } from '../stormRange';

const today = '2026-03-26'; // a Thursday
const storm = (inDays: number, before: number, after: number, late = false): NextStorm => {
  const expected = addDays(today, inDays);
  return { expected, earliest: addDays(expected, -before), latest: addDays(expected, after), late };
};

describe('rangeWords', () => {
  it('says how far either side the storm may come, from its wider side', () => {
    expect(rangeWords(storm(10, 2, 1))).toBe('a day or two');
    expect(rangeWords(storm(10, 2, 4))).toBe('a few days');
    expect(rangeWords(storm(10, 8, 6))).toBe('about a week');
    expect(rangeWords(storm(30, 14, 14))).toBe('a couple of weeks');
    expect(rangeWords(storm(90, 24, 24))).toBe('a few weeks');
  });
});

describe('getStormBanner', () => {
  it('says nothing while the storm is still far off', () => {
    expect(getStormBanner(storm(4, 3, 3), today)).toBeNull();
  });

  it('gives the day first, then how firm it is', () => {
    expect(getStormBanner(storm(3, 3, 4), today)).toEqual({
      message: 'Your storm may roll in around Sunday.',
      note: 'Give or take a few days.',
    });
    expect(getStormBanner(storm(1, 2, 2), today)?.message).toBe('Your storm may roll in tomorrow.');
    expect(getStormBanner(storm(0, 2, 2), today)?.message).toBe('Your storm may roll in today.');
  });

  it('keeps a wide range in words, never a far-off span', () => {
    expect(getStormBanner(storm(2, 20, 25), today)?.note).toBe('Give or take a few weeks.');
  });

  it('when late, never counts the days: it gives the day it moved to', () => {
    expect(getStormBanner(storm(2, 2, 4, true), today)).toEqual({
      message: 'Your storm is taking its time.',
      note: 'It may come around Saturday.',
    });
    expect(getStormBanner(storm(9, 9, 12, true), today)?.note).toBe('It may come around Sat 4.');
  });

  it('says today or tomorrow plainly, without "around"', () => {
    expect(getStormBanner(storm(1, 1, 3, true), today)?.note).toBe('It may come tomorrow.');
    expect(getStormBanner(storm(0, 0, 3, true), today)?.note).toBe('It may come today.');
    for (const s of [storm(1, 2, 2), storm(1, 1, 3, true), storm(0, 0, 3, true)]) {
      const banner = getStormBanner(s, today)!;
      expect(`${banner.message} ${banner.note}`).not.toMatch(/around (today|tomorrow)/);
    }
  });

  it('stays in the weather voice', () => {
    const texts = [storm(0, 2, 2), storm(2, 20, 25), storm(2, 2, 4, true)].flatMap((s) => {
      const banner = getStormBanner(s, today)!;
      return [banner.message, banner.note];
    });
    for (const text of texts) expect(text).not.toMatch(CLINICAL_WORDS);
  });
});

describe('getStormDayBanner', () => {
  it('words the storm under way, and one running past its usual length', () => {
    expect(getStormDayBanner(false)).toBe('Storm under way. Take it easy.');
    expect(getStormDayBanner(true)).toBe('This storm is lasting longer than usual.');
  });

  it('stays in the weather voice, with no dash', () => {
    for (const text of [getStormDayBanner(false), getStormDayBanner(true)]) {
      expect(text).not.toMatch(CLINICAL_WORDS);
      expect(text).not.toMatch(/[—–]| - /);
    }
  });
});
