// The forecast model (docs/features/forecast.md §3, §7): the next cycle's length and its range, learned
// from the logged lengths alone. Pure numbers, no fixed bounds.
//
// - A weighted middle in proportions (logs of the lengths), so 10% off weighs the same at 28 days
//   as at 120. Recent cycles count more (the weight halves every 6 cycles); a cycle far from the
//   person's usual, measured against their own spread, counts less, down to 0 (Tukey biweight).
// - The onboarding answer counts as ~2 cycles and fades fast as real cycles come in (half every 2).
// - The range holds ~80% of real starts: the person's own spread (blended with a population
//   value while there are few cycles), widened when little is known.
// - New normal: the last 3 cycles all far from the usual, on the same side and close to each
//   other become the forecast. With 2 such cycles it only "watches": the range widens to them.
// - The cycles' pattern (cyclePattern.ts) moves two settings: how fast old cycles fade and the
//   spread the range starts from.

import { CyclePattern, getCyclePattern, getPatternSettings } from './cyclePattern';

export interface LengthPrior {
  length: number; // days
  weight: number; // how many cycles it counts as
  spread: number; // starting spread, in proportions (log scale)
}

// The onboarding answer: ~2 cycles' worth, with a population spread (~2.6 days at 29).
export const POPULATION_SPREAD = 0.09;
export const ANSWER_WEIGHT = 2;
// "It varies a lot": the population middle, counted less, with a wide spread.
export const VARIES_PRIOR: LengthPrior = { length: 29, weight: 1, spread: 0.2 };

export interface CycleLengthEstimate {
  centre: number; // expected length, days (not rounded)
  low: number; // ~80% of real lengths fall in [low, high], days
  high: number;
  newNormal: boolean; // the forecast follows the last cycles, which changed
  watching: boolean; // the last 2 cycles changed: range widened, centre kept
  pattern: CyclePattern;
}

const HALF_LIFE = 6; // cycles
const ANSWER_HALF_LIFE = 2; // the onboarding answer fades faster: half its weight every 2 real cycles
const BIWEIGHT_C = 4.685;
const MIN_SPREAD = 0.035; // ~1 day at 28
const FAR = 3; // spreads from the middle: a cycle that far counts as changed
const NEW_NORMAL_RUN = 3;
const WATCH_RUN = 2;
const RUN_CONSISTENCY = Math.log(1.35); // a run's cycles within 35% of each other
const MIN_DEGREES = 3; // keeps the cold-start range from blowing up

// Student t quantile at 0.9 (an 80% two-sided range), by degrees of freedom.
const T90: [number, number][] = [
  [30, 1.31], [20, 1.325], [15, 1.341], [10, 1.372], [9, 1.383], [8, 1.397], [7, 1.415],
  [6, 1.44], [5, 1.476], [4, 1.533], [3, 1.638], [2, 1.886], [1, 3.078],
];
function t90(degrees: number): number {
  if (degrees > 60) return 1.2816;
  return (T90.find(([df]) => degrees >= df) ?? T90[T90.length - 1])[1];
}

const sum = (values: number[]) => values.reduce((s, v) => s + v, 0);

function weightedMedian(values: number[], weights: number[]): number {
  const order = values.map((_, i) => i).sort((a, b) => values[a] - values[b]);
  const half = sum(weights) / 2;
  let acc = 0;
  for (const i of order) {
    acc += weights[i];
    if (acc >= half) return values[i];
  }
  return values[order[order.length - 1]];
}

// Recency weights for n values, oldest first: the last counts 1, halving every halfLife.
function recency(n: number, halfLife: number): number[] {
  return Array.from({ length: n }, (_, i) => Math.pow(0.5, (n - 1 - i) / halfLife));
}

interface Fit {
  middle: number; // log
  spread: number; // log
  realWeight: number; // effective number of real cycles behind it
  priorWeight: number; // what's left of the onboarding answer (faded, and less if far off)
}

// The robust weighted middle of logs y (oldest first), the prior as the oldest observation.
function fit(y: number[], prior: LengthPrior | null, halfLife = HALF_LIFE, counts?: number[]): Fit {
  const n = y.length;
  const values = prior ? [Math.log(prior.length), ...y] : y;
  const real = recency(n, halfLife).map((w, i) => w * (counts?.[i] ?? 1));
  const base = prior ? [prior.weight * Math.pow(0.5, n / ANSWER_HALF_LIFE), ...real] : real;

  let middle = weightedMedian(values, base);
  const mad = weightedMedian(values.map((v) => Math.abs(v - middle)), base);
  const scale = Math.max(MIN_SPREAD, 1.4826 * mad);
  let weights = base;
  for (let it = 0; it < 20; it++) {
    const next = values.map((v, i) => {
      const z = (v - middle) / scale / BIWEIGHT_C;
      return Math.abs(z) < 1 ? base[i] * (1 - z * z) ** 2 : 0;
    });
    if (sum(next) < 1e-9) break;
    weights = next;
    middle = sum(weights.map((w, i) => w * values[i])) / sum(weights);
  }

  // The spread from the real cycles, blended with the prior's while they're few.
  const fitted = prior ? weights.slice(1) : weights;
  const realTotal = sum(fitted);
  const realWeight = realTotal > 0 ? realTotal ** 2 / sum(fitted.map((w) => w * w)) : 0;
  const priorSpread = prior?.spread ?? POPULATION_SPREAD;
  const priorCount = prior?.weight ?? ANSWER_WEIGHT;
  let variance = priorSpread ** 2;
  if (realWeight > 1) {
    const own = (sum(fitted.map((w, i) => w * (y[i] - middle) ** 2)) / realTotal) * (realWeight / (realWeight - 1));
    variance = (priorCount * priorSpread ** 2 + (realWeight - 1) * own) / (priorCount + realWeight - 1);
  }
  const priorWeight = prior ? weights[0] : 0;
  return { middle, spread: Math.max(MIN_SPREAD, Math.sqrt(variance)), realWeight, priorWeight };
}

function toEstimate(f: Fit, pattern: CyclePattern): CycleLengthEstimate {
  const known = Math.max(f.realWeight + f.priorWeight, 1);
  const half = t90(Math.max(MIN_DEGREES, known - 1)) * f.spread * Math.sqrt(1 + 1 / known);
  return {
    centre: Math.exp(f.middle),
    low: Math.exp(f.middle - half),
    high: Math.exp(f.middle + half),
    newNormal: false,
    watching: false,
    pattern,
  };
}

// The trailing run of cycles far from the middle, on the same side and close to each other.
function changedRun(y: number[], f: Fit): number[] {
  let from = y.length;
  let side = 0;
  for (let i = y.length - 1; i >= 0; i--) {
    const u = (y[i] - f.middle) / f.spread;
    if (Math.abs(u) < FAR) break;
    if (side === 0) side = Math.sign(u);
    if (Math.sign(u) !== side) break;
    from = i;
  }
  const run = y.slice(from);
  return run.length > 0 && Math.max(...run) - Math.min(...run) < RUN_CONSISTENCY ? run : [];
}

// The next cycle's length from the logged lengths (oldest first) and the onboarding answer.
// counts[i]: how much cycle i counts (1 by default; a possible missed log counts half until answered).
export function estimateCycleLength(lengths: number[], answer: LengthPrior, counts?: number[]): CycleLengthEstimate {
  const keep = lengths.map((l) => l > 0);
  const valid = lengths.filter((_, i) => keep[i]);
  const validCounts = counts?.filter((_, i) => keep[i]);
  const y = valid.map(Math.log);
  const pattern = getCyclePattern(valid);
  const settings = getPatternSettings(pattern);
  const prior = settings ? { ...answer, spread: settings.spread } : answer;
  const usual = fit(y, prior, settings?.halfLife, validCounts);
  const run = changedRun(y, usual);

  if (run.length >= NEW_NORMAL_RUN && run.length < y.length) {
    // The new normal stands on its own: the older cycles and the onboarding answer are the past.
    return { ...toEstimate(fit(run, null), pattern), newNormal: true };
  }
  const estimate = toEstimate(usual, pattern);
  if (run.length >= WATCH_RUN && run.length < y.length) {
    const runMiddle = Math.exp(sum(run) / run.length);
    return {
      ...estimate,
      low: Math.min(estimate.low, runMiddle),
      high: Math.max(estimate.high, runMiddle),
      watching: true,
    };
  }
  return estimate;
}

const STORMS_KEPT = 6;
const STORM_HALF_LIFE = 3;

// The storm's usual length: a weighted middle of the last 6 logged storms, the onboarding answer
// counting as ~2 more that fade as storms are logged (like the cycle's answer).
export function estimateStormLength(lengths: number[], answer: number): number {
  const recent = lengths.filter((l) => l > 0).slice(-STORMS_KEPT);
  const answerWeight = ANSWER_WEIGHT * Math.pow(0.5, lengths.length / ANSWER_HALF_LIFE);
  const weights = [answerWeight, ...recency(recent.length, STORM_HALF_LIFE)];
  return Math.max(1, Math.round(weightedMedian([answer, ...recent], weights)));
}

export interface LateEstimate {
  length: number; // expected length, days, never before minLength
  high: number; // the range's end; its start is minLength (any day now)
}

// A storm past its range moves forward with the days (docs/features/forecast.md §3.3): from the person's
// own cycles that ran at least minLength (recent ones counting more), plus a gentle push past
// today worth one cycle, so a single old long one doesn't take over. With none, only the push.
// Integer days in and out: usual and latest are the forecast's (getEffectiveAverages).
export function estimateLateLength(lengths: number[], usual: number, latest: number, minLength: number): LateEstimate {
  const push = Math.max(1, Math.round((latest - usual) / 2));
  const weights = recency(lengths.length, HALF_LIFE);
  const longer = lengths.map((l, i) => [l, weights[i]] as const).filter(([l]) => l >= minLength);
  const values = [minLength + push, ...longer.map(([l]) => l)];
  const valueWeights = [1, ...longer.map(([, w]) => w)];
  const length = Math.max(minLength + 1, Math.round(weightedMedian(values, valueWeights)));
  return { length, high: Math.max(length + push, minLength + 2 * push) };
}
