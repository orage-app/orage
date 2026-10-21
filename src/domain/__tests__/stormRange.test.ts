import { CLINICAL_WORDS } from '../clinicalWords';
import { addDays } from '../dateMath';
import { NextStorm } from '../forecast';
import { getStormBanner, getStormDayBanner } from '../stormRange';

const today = '2026-03-26'; // a Thursday
const storm = (inDays: number, before: number, after: number, late = false, due = false): NextStorm => {
  const expected = addDays(today, inDays);
  return { expected, earliest: addDays(expected, -before), latest: addDays(expected, after), late, due };
};

describe('getStormBanner', () => {
  it('says nothing while the storm is still far off', () => {
    expect(getStormBanner(storm(4, 3, 3), today)).toBeNull();
  });

  it('counts down in one short line, never giving its range (TEST_FINDINGS P4, E30)', () => {
    expect(getStormBanner(storm(3, 3, 4), today)).toBe('Storm expected in ~3 days.');
    expect(getStormBanner(storm(2, 20, 25), today)).toBe('Storm expected in ~2 days.');
    expect(getStormBanner(storm(1, 2, 2), today)).toBe('Storm likely tomorrow.');
    expect(getStormBanner(storm(0, 2, 2), today)).toBe('Storm likely today.');
  });

  it('says "today" from its expected day until it comes or runs late (E34)', () => {
    // The forecast draws it from tomorrow once its day has gone by; Home keeps saying today.
    expect(getStormBanner(storm(1, 2, 2, false, true), today)).toBe('Storm likely today.');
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
