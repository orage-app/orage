// Cycle patterns (docs/features/forecast.md §6–7), read from the person's own lengths with no cause
// attached. Behaviour only, never shown: they move two of the model's settings and decide whether
// Your cycles may ask about a missed log (steady cycles only). Ported from the research script
// (design/research/forecast/patterns.js), which measured them on synthetic people.

export type CyclePattern =
  | 'learning' // fewer than 3 cycles
  | 'steady' // a small spread
  | 'variable' // a spread above ~10% (about ±3 days at 28)
  | 'long' // the middle of the last 6 over 38 days (FIGO's "infrequent")
  | 'shifting' // the last 3 or more on one side of the earlier ones, or a clear trend
  | 'settling'; // long first cycles shrinking back to a calm rhythm (after a birth, the pill)

const WINDOW = 8; // the pattern reads the last 8 cycles
const PRIOR_SPREAD = 0.06;
const PRIOR_COUNT = 2;
const VARIABLE_SPREAD = 0.1;
const LONG_DAYS = 38;
const FAR_SPREADS = 3;
const FAR_MIN = Math.log(1.2); // a cycle "far" from the others: more than 3 spreads and 20%
const RUN = 3;
const RUN_CONSISTENCY = Math.log(1.35);
const DRIFT = Math.log(1.15); // a trend: 15% over the window…
const TAU = 0.6; // …with most pairs going the same way

export function median(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  const n = sorted.length;
  return n % 2 ? sorted[(n - 1) / 2] : (sorted[n / 2 - 1] + sorted[n / 2]) / 2;
}

// A spread from successive differences, so a trend or a step doesn't inflate it; shrunk to a
// small prior while there are few cycles.
function spread(y: number[]): number {
  const diffs = y.slice(1).map((v, i) => Math.abs(v - y[i]));
  const own = diffs.length ? median(diffs) / 0.954 : PRIOR_SPREAD; // median |X1 - X2| = 0.954 σ
  return Math.sqrt((PRIOR_COUNT * PRIOR_SPREAD ** 2 + diffs.length * own ** 2) / (PRIOR_COUNT + diffs.length));
}

// Theil–Sen slope and Kendall's tau: a trend that a single odd cycle can't fake.
function trend(y: number[]): { slope: number; tau: number } {
  const slopes: number[] = [];
  let concordant = 0;
  let discordant = 0;
  for (let i = 0; i < y.length; i++) {
    for (let j = i + 1; j < y.length; j++) {
      const slope = (y[j] - y[i]) / (j - i);
      slopes.push(slope);
      if (slope > 0) concordant++;
      else if (slope < 0) discordant++;
    }
  }
  return { slope: median(slopes), tau: (concordant - discordant) / Math.max(1, slopes.length) };
}

function isSettling(all: number[]): boolean {
  for (let k = Math.min(3, all.length - 3); k >= 1; k--) {
    if (all.length > k + 6) continue; // only while the first cycles are recent
    const rest = all.slice(k);
    const restMiddle = median(rest);
    const restSpread = spread(rest);
    const far = all.slice(0, k).map((v) => v - restMiddle);
    const threshold = Math.max(FAR_SPREADS * restSpread, FAR_MIN);
    const shrinking = far.every((v, i) => i === 0 || v <= far[i - 1] + 0.05);
    if (far.every((v) => v > threshold) && shrinking && restSpread < VARIABLE_SPREAD) return true;
  }
  return false;
}

function isShifting(y: number[]): boolean {
  const n = y.length;
  for (let k = n - 2; k >= RUN; k--) {
    const early = y.slice(0, n - k);
    const late = y.slice(n - k);
    const earlyMiddle = median(early);
    const threshold = Math.max(FAR_SPREADS * spread(early), FAR_MIN);
    const moves = late.map((v) => v - earlyMiddle);
    const oneSide = moves.every((v) => Math.abs(v) > threshold && Math.sign(v) === Math.sign(moves[0]));
    if (oneSide && Math.max(...late) - Math.min(...late) < RUN_CONSISTENCY) return true;
  }
  if (n >= 5) {
    const { slope, tau } = trend(y);
    if (Math.abs(slope * (n - 1)) >= DRIFT && Math.abs(tau) >= TAU) return true;
  }
  return false;
}

// The pattern of the logged cycle lengths (days, oldest first).
export function getCyclePattern(lengths: number[]): CyclePattern {
  const all = lengths.filter((l) => l > 0).map(Math.log);
  if (all.length < 3) return 'learning';
  const y = all.slice(-WINDOW);
  if (isSettling(all)) return 'settling';
  if (isShifting(y)) return 'shifting';
  if (Math.exp(median(y.slice(-6))) > LONG_DAYS) return 'long';
  return spread(y) > VARIABLE_SPREAD ? 'variable' : 'steady';
}

export interface PatternSettings {
  halfLife: number; // cycles: how fast old cycles fade
  spread: number; // the starting spread (log scale), blended with the person's own
}

// The two settings a pattern may move (the research's "2-knob rule"): changing cycles let old ones
// fade fast (half every 3), the others keep the usual 6 (the research's 12 cost perimenopause half
// a day in forecastSim); variable and long ones start wide, steady ones narrow. Learning keeps the
// defaults.
export function getPatternSettings(pattern: CyclePattern): PatternSettings | null {
  if (pattern === 'learning') return null;
  const halfLife = pattern === 'shifting' || pattern === 'settling' ? 3 : 6;
  const spread = pattern === 'variable' || pattern === 'long' ? 0.14 : pattern === 'steady' ? 0.06 : 0.09;
  return { halfLife, spread };
}
