// Made-up people for the story tests (tests only, never imported by the app): how their storms
// really come, and how they log them on Home. A fixed seed per kind gives the same people on every
// run, so a failure can be replayed (docs/features/story-tests.md).
import { makeRandom, Random } from '../forecastSim/people';
import { JournalFrequency } from '../reminders';
import { CycleSettings } from '../types';

export interface StoryStorm {
  gap: number; // days from the previous storm's start (the first: days before onboarding)
  length: number; // days it really lasts
  startDelay: number; // days after it starts that the person logs it
  endDelay: number | null; // days after it ends that they log the end; null: never
  missed: boolean; // never logged at all
}

export interface StoryPerson {
  name: string;
  settings: CycleSettings; // the onboarding answers
  storms: StoryStorm[]; // oldest first; the first one is under way or just past at onboarding
  lightRainChance: number; // per day, the chance they mark light rain
  journalChance: number; // per day, the chance they write a page
  journalEvery: JournalFrequency;
}

const KINDS = {
  // 28 ± 1, logs on the day.
  steady: (r: Random) => person(r, { cycle: () => r.normalInt(28, 1), storm: () => r.intBetween(4, 6) }),
  // 21 to 45 days.
  irregular: (r: Random) => person(r, { cycle: () => r.intBetween(21, 45), storm: () => r.intBetween(3, 7), answer: 32 }),
  // 6 to 9 day storms.
  longStorms: (r: Random) => person(r, { cycle: () => r.normalInt(29, 2), storm: () => r.intBetween(6, 9), stormAnswer: 7 }),
  // 2 to 3 day storms.
  shortStorms: (r: Random) => person(r, { cycle: () => r.normalInt(27, 2), storm: () => r.intBetween(2, 3), stormAnswer: 3 }),
  // Onboarding's "It varies a lot".
  varies: (r: Random) => person(r, { cycle: () => r.intBetween(24, 50), storm: () => r.intBetween(3, 7), varies: true }),
  // Forgets to log the end now and then, or logs it days later.
  forgetsEnds: (r: Random) =>
    person(r, {
      cycle: () => r.normalInt(28, 2),
      storm: () => r.intBetween(4, 6),
      endDelay: () => (r.uniform() < 0.3 ? null : r.intBetween(0, 6)),
    }),
  // Logs starts a day or two late, and misses a whole storm now and then.
  lateLogger: (r: Random) =>
    person(r, {
      cycle: () => r.normalInt(28, 2),
      storm: () => r.intBetween(4, 6),
      startDelay: () => r.intBetween(0, 2),
      missed: () => r.uniform() < 0.1,
    }),
  // Storms that come weeks late now and then.
  lateStorms: (r: Random) =>
    person(r, { cycle: () => (r.uniform() < 0.25 ? r.intBetween(40, 70) : r.normalInt(28, 2)), storm: () => r.intBetween(4, 6) }),
} satisfies Record<string, (r: Random) => StoryPerson>;

export type StoryKind = keyof typeof KINDS;
export const STORY_KINDS = Object.keys(KINDS) as StoryKind[];

interface Habits {
  cycle: () => number;
  storm: () => number;
  answer?: number;
  stormAnswer?: number;
  varies?: boolean;
  startDelay?: () => number;
  endDelay?: () => number | null;
  missed?: () => boolean;
}

const STORMS = 16; // enough for a year of the longest cycles here

function person(r: Random, h: Habits): StoryPerson {
  const storms: StoryStorm[] = Array.from({ length: STORMS }, (_, i) => ({
    gap: i === 0 ? r.intBetween(0, 20) : h.cycle(),
    length: h.storm(),
    startDelay: h.startDelay?.() ?? 0,
    endDelay: h.endDelay ? h.endDelay() : 0,
    missed: i > 0 && (h.missed?.() ?? false),
  }));
  return {
    name: '',
    settings: {
      averageCycleLength: h.answer ?? 28,
      averagePeriodLength: h.stormAnswer ?? 5,
      ...(h.varies ? { cycleVaries: true } : {}),
    },
    storms,
    lightRainChance: 0.03,
    journalChance: r.uniform() * 0.6,
    journalEvery: ([1, 3, 7] as const)[r.intBetween(0, 2)],
  };
}

// A seed from the kind's name, so each kind has its own people.
export function seedOf(name: string): number {
  return [...name].reduce((seed, c) => (Math.imul(seed, 31) + c.charCodeAt(0)) | 0, 5000);
}

export function generateStoryPeople(kind: StoryKind, count: number): StoryPerson[] {
  const random = makeRandom(seedOf(kind));
  return Array.from({ length: count }, (_, i) => ({ ...KINDS[kind](random), name: `${kind} #${i}` }));
}
