import { KNOWN_CAUSES } from '../storyWalk/known';
import { FULL_EVERY, RANDOM_WALKS } from '../storyWalk/suite';
import { randomPolicy, report, walk } from '../storyWalk/walker';

// Story tests v2 (docs/features/story-tests.md): random walkers do anything the screens offer, the
// clock jumping and going back, and every promise of §3 looks at every screen each morning. A
// failure passes only when an open finding's exact cause is behind it (known.ts); a promise is
// never loosened to pass.

const MORNINGS = 300;

const results = Array.from({ length: RANDOM_WALKS }, (_, i) => walk(randomPolicy(3000 + i, MORNINGS), { fullEvery: FULL_EVERY }));

describe('story promises, random walks', () => {
  it('keeps every promise, but for open findings', () => {
    expect(report(results.flatMap((r) => r.failures).filter((f) => !f.finding))).toEqual([]);
  });

  it('never refuses what a screen offers (A2), but for open findings', () => {
    expect(report(results.flatMap((r) => r.refusals).filter((f) => !f.finding))).toEqual([]);
  });

  // Each open finding still happens, and nothing else is excused: a fix shows here as an id to
  // take out of known.ts (with its excuse).
  it('still finds each open finding', () => {
    const found = new Set(results.flatMap((r) => [...r.failures, ...r.refusals]).map((f) => f.finding));
    expect(Object.keys(KNOWN_CAUSES).filter((id) => !found.has(id))).toEqual([]);
  });

  it('checks every morning once onboarded', () => {
    expect(results.every((r) => r.mornings > MORNINGS / 2)).toBe(true);
  });
});
