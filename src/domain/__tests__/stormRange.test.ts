import { CLINICAL_WORDS } from '../clinicalWords';
import { addDays } from '../dateMath';
import { NextStorm } from '../forecast';
import { getStormBanner, getStormDayBanner } from '../stormRange';

const today = '2026-03-26'; // a Thursday
const storm = (inDays: number, before: number, after: number, late = false): NextStorm => {
  const expected = addDays(today, inDays);
  return { expected, earliest: addDays(expected, -before), latest: addDays(expected, after), late };
};

describe('getStormBanner', () => {
  it('says nothing while the storm is still far off', () => {
    expect(getStormBanner(storm(4, 3, 3), today)).toBeNull();
  });

  it('gives the storm’s day in one short line, never its range (TEST_FINDINGS P4)', () => {
    expect(getStormBanner(storm(3, 3, 4), today)).toBe('Storm around Sunday.');
    expect(getStormBanner(storm(2, 20, 25), today)).toBe('Storm around Saturday.');
    expect(getStormBanner(storm(1, 2, 2), today)).toBe('Storm likely tomorrow.');
    expect(getStormBanner(storm(0, 2, 2), today)).toBe('Storm likely today.');
  });

  it('when late, never counts the days nor gives a day', () => {
    expect(getStormBanner(storm(2, 2, 4, true), today)).toBe('Your storm is running late.');
    expect(getStormBanner(storm(9, 9, 12, true), today)).toBe('Your storm is running late.');
  });

  it('stays in the weather voice', () => {
    for (const s of [storm(0, 2, 2), storm(1, 2, 2), storm(3, 3, 4), storm(2, 2, 4, true)]) {
      expect(getStormBanner(s, today)).not.toMatch(CLINICAL_WORDS);
    }
  });
});

describe('getStormDayBanner', () => {
  it('words the storm under way, and one running past its usual length', () => {
    expect(getStormDayBanner(false)).toBe('Storm under way. Take it easy.');
    expect(getStormDayBanner(true)).toBe('A longer storm than usual.');
  });

  it('stays in the weather voice, with no dash', () => {
    for (const text of [getStormDayBanner(false), getStormDayBanner(true)]) {
      expect(text).not.toMatch(CLINICAL_WORDS);
      expect(text).not.toMatch(/[—–]| - /);
    }
  });
});
