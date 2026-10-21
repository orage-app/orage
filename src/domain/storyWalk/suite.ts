// The story tests' people, as a Jest suite (tests only): the kinds are spread over a few test
// files so they run side by side (docs/features/story-tests.md §8).
import { generateStoryPeople, personPolicy, StoryKind, WALK_DAYS } from './people';
import { report, walk } from './walker';

export const PEOPLE_PER_KIND = Number(process.env.STORY_PEOPLE ?? 4);

export function describePeople(kinds: StoryKind[]): void {
  describe('story people', () => {
    it.each(kinds)('%s: a year that keeps every promise, but for open findings', (kind) => {
      const results = generateStoryPeople(kind, PEOPLE_PER_KIND).map((p) => walk(personPolicy(p), { fullEvery: 7 }));
      expect(report(results.flatMap((r) => [...r.refusals, ...r.failures]).filter((f) => !f.finding))).toEqual([]);
      expect(results.every((r) => r.mornings === WALK_DAYS)).toBe(true);
    });
  });
}
