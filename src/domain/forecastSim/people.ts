// Made-up people for the forecast simulation (tests only, never imported by the app): each one is
// a list of cycle lengths in days, oldest first. A fixed seed per scenario gives the same people
// on every run, so the scores can be pinned. Ported from the research script
// (design/research/forecast/sim.js), same generator and seeds.

export interface SimPerson {
  lengths: number[];
  skip?: Set<number>; // cycles not scored (the outlier itself, a missed log: nobody can forecast them)
  change?: number; // index of the first cycle of a new normal, for the adaptation score
}

// What each scenario's people would answer at onboarding ("How many days usually pass between
// storms?"), before any cycle is logged.
export const SIM_ANSWERS: Record<SimScenario, number> = {
  regular: 28,
  variable: 32,
  outlier125: 28,
  missedLog: 28,
  regime28to120: 28,
  long120: 120,
  perimenopause: 26,
  adolescent: 33,
  twoLongThenBack: 28,
  postpartum: 28, // what it was before
};

export const SIM_CYCLE_COUNT = 20;

// mulberry32: a small, fast seeded generator.
function mulberry32(seed: number): () => number {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export interface Random {
  uniform: () => number;
  normalInt: (mean: number, sd: number) => number; // a length, never under 10 days
  logNormalInt: (median: number, logSd: number) => number;
  intBetween: (min: number, max: number) => number;
}

export function makeRandom(seed: number): Random {
  const uniform = mulberry32(seed);
  const normal = () => {
    let u = 0;
    let v = 0;
    while (u === 0) u = uniform();
    while (v === 0) v = uniform();
    return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
  };
  const length = (x: number) => Math.max(10, Math.round(x));
  return {
    uniform,
    normalInt: (mean, sd) => length(mean + sd * normal()),
    logNormalInt: (median, logSd) => length(median * Math.exp(logSd * normal())),
    intBetween: (min, max) => min + Math.floor(uniform() * (max - min + 1)),
  };
}

const C = SIM_CYCLE_COUNT;
const times = <T>(n: number, f: (i: number) => T): T[] => Array.from({ length: n }, (_, i) => f(i));

const SCENARIOS = {
  // 28 ± 2: most people.
  regular: (r: Random): SimPerson => ({ lengths: times(C, () => r.normalInt(28, 2)) }),
  // 32 ± 6.
  variable: (r) => ({ lengths: times(C, () => Math.max(18, r.normalInt(32, 6))) }),
  // One 125-day cycle among 28s.
  outlier125: (r) => {
    const lengths = times(C, () => r.normalInt(28, 2));
    const i = r.intBetween(4, 14);
    lengths[i] = 125;
    return { lengths, skip: new Set([i]) };
  },
  // A storm never logged: one gap of two cycles.
  missedLog: (r) => {
    const lengths = times(C, () => r.normalInt(28, 2));
    const i = r.intBetween(4, 14);
    lengths[i] = r.normalInt(28, 2) + r.normalInt(28, 2);
    return { lengths, skip: new Set([i]) };
  },
  // 8 cycles of 28, then ~120 for good.
  regime28to120: (r) => ({
    lengths: times(C, (i) => (i < 8 ? r.normalInt(28, 2) : r.normalInt(120, 10))),
    change: 8,
  }),
  // ~120 days from the start (about 3 storms a year).
  long120: (r) => ({ lengths: times(C, () => r.logNormalInt(120, 0.15)) }),
  // Shortening, then irregular, then long and very irregular.
  perimenopause: (r) => ({
    lengths: times(C, (i) => {
      if (i < 6) return r.normalInt(26, 2);
      if (i < 13) return r.uniform() < 0.2 ? r.intBetween(45, 70) : Math.max(15, r.normalInt(24, 4));
      return r.uniform() < 0.3 ? r.intBetween(60, 120) : r.logNormalInt(40, 0.3);
    }),
  }),
  // Long and variable, settling over the years, with some very long ones.
  adolescent: (r) => ({
    lengths: times(C, (i) => {
      const f = i / (C - 1);
      return r.uniform() < 0.08 ? r.intBetween(50, 75) : r.logNormalInt(33 - 4 * f, 0.22 - 0.1 * f);
    }),
  }),
  // Two ~60-day cycles, then back to 28.
  twoLongThenBack: (r) => {
    const lengths = times(C, () => r.normalInt(28, 2));
    const i = r.intBetween(5, 12);
    lengths[i] = r.normalInt(60, 3);
    lengths[i + 1] = r.normalInt(60, 3);
    return { lengths, skip: new Set([i, i + 1]) };
  },
  // After a birth: 52, 40, 34, then 28.
  postpartum: (r) => {
    const lengths = [r.normalInt(52, 6), r.normalInt(40, 5), r.normalInt(34, 3)];
    while (lengths.length < C) lengths.push(r.normalInt(28, 2));
    return { lengths };
  },
} satisfies Record<string, (r: Random) => SimPerson>;

export type SimScenario = keyof typeof SCENARIOS;
export const SIM_SCENARIOS = Object.keys(SCENARIOS) as SimScenario[];

export function generatePeople(scenario: SimScenario, count: number): SimPerson[] {
  const random = makeRandom(1000 + scenario.length * 7919);
  return times(count, () => SCENARIOS[scenario](random));
}
