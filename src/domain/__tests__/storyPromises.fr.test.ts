import { getLanguage, setLanguage } from '../../i18n';
import { generateStoryPeople, personPolicy } from '../storyWalk/people';
import { FULL_EVERY } from '../storyWalk/suite';
import { randomPolicy, report, walk } from '../storyWalk/walker';

// The story walk with the screens in French (docs/features/french.md): the promises read the
// catalogs, so French that says the wrong thing for the moment (a banner, a word, a reminder, a
// clinical word) fails here. npm test walks a few; `npm run story:full` walks them all in French too.
setLanguage('fr');

const results = [
  ...Array.from({ length: 4 }, (_, i) => walk(randomPolicy(7000 + i, 300), { fullEvery: FULL_EVERY })),
  ...generateStoryPeople('steady', 2).map((p) => walk(personPolicy(p), { fullEvery: FULL_EVERY })),
];

describe('story promises in French', () => {
  it('reads the screens in French', () => {
    expect(getLanguage()).toBe('fr');
    expect(results.some((r) => r.mornings > 0)).toBe(true);
  });

  it('keeps every promise, but for open findings', () => {
    expect(report(results.flatMap((r) => [...r.failures, ...r.refusals]).filter((f) => !f.finding))).toEqual([]);
  });
});
