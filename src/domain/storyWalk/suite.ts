// The story tests' people, as a Jest suite (tests only): the kinds are spread over a few test
// files so they run side by side (docs/features/story-tests.md §8).
import { generateStoryPeople, personPolicy, StoryKind, WALK_DAYS } from './people';
import { report, walk } from './walker';
import { Language, setLanguage } from '../../i18n';

// npm test walks a few people per kind; the full run (STORY_FULL=1, `npm run story:full`) many
// more, every check on every morning.
export const STORY_FULL = !!process.env.STORY_FULL;
export const PEOPLE_PER_KIND = Number(process.env.STORY_PEOPLE ?? (STORY_FULL ? 20 : 4));
export const RANDOM_WALKS = STORY_FULL ? 100 : 10;
export const FULL_EVERY = STORY_FULL ? 1 : 7; // every nth morning sees the calendar's whole reach

// The language the screens are read in: English, or French with STORY_LANG=fr (story:full runs
// both; npm test has storyPromises.fr.test.ts). The promises read the catalogs, so they hold in both.
export const STORY_LANGUAGE: Language = process.env.STORY_LANG === 'fr' ? 'fr' : 'en';
setLanguage(STORY_LANGUAGE);

export function describePeople(kinds: StoryKind[]): void {
  describe('story people', () => {
    it.each(kinds)('%s: a year that keeps every promise, but for open findings', (kind) => {
      const results = generateStoryPeople(kind, PEOPLE_PER_KIND).map((p) => walk(personPolicy(p), { fullEvery: FULL_EVERY }));
      expect(report(results.flatMap((r) => [...r.refusals, ...r.failures]).filter((f) => !f.finding))).toEqual([]);
      expect(results.every((r) => r.mornings === WALK_DAYS)).toBe(true);
    });
  });
}
