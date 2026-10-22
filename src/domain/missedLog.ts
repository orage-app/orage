import { addDays, daysBetween } from './dateMath';
import { estimateCycleLength, LengthPrior } from './cycleModel';
import { getCyclePattern } from './cyclePattern';
import { t } from '../i18n';

// A possible missed log (docs/features/forecast.md §3.5): a past cycle about 2× or 3× the usual, for
// someone whose other cycles are steady, may hide a storm that was never logged. Orage asks in
// Your cycles rather than guessing; until it's answered, that cycle counts half. Varying or long
// cycles are never asked about: a long one can't be told from a missed log there, and asking
// would read as a judgement.

const NEAR_MULTIPLE = 0.12; // within 12% of 2× or 3× the usual
const MULTIPLES = [2, 3];

function nearMultiple(ratio: number): boolean {
  return MULTIPLES.some((m) => Math.abs(ratio / m - 1) <= NEAR_MULTIPLE);
}

function median(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  const n = sorted.length;
  return n % 2 ? sorted[(n - 1) / 2] : (sorted[n / 2 - 1] + sorted[n / 2]) / 2;
}

// The usual length without cycle i, or null when the other cycles aren't steady.
function usualWithout(lengths: number[], i: number, answer: LengthPrior): number | null {
  const others = lengths.filter((_, j) => j !== i);
  if (getCyclePattern(others) !== 'steady') return null;
  return estimateCycleLength(others, answer).centre;
}

// Which cycles (indices into lengths, oldest first) may hide a missed log. kept[i]: the person
// said this one was just long, so it's never asked about again.
export function getMissedLogCandidates(lengths: number[], answer: LengthPrior, kept: boolean[] = []): number[] {
  if (lengths.length < 4) return [];
  const rough = median(lengths);
  return lengths.flatMap((length, i) => {
    if (kept[i] || length < 1.6 * rough) return []; // a quick check before the full one
    const usual = usualWithout(lengths, i, answer);
    return usual !== null && nearMultiple(length / usual) ? [i] : [];
  });
}

export interface MissedLogQuestion {
  index: number; // the cycle's place in the history (oldest first)
  cycleStart: string;
  nextStart: string;
  likelyDay: string; // where a storm would have come: a usual cycle after its start
}

// The question for Your cycles: the most recent passed cycle that may hide a missed log, if any.
// cycleStarts are the passed cycles' starts, oldest first, and nextStart the current cycle's.
export function getMissedLogQuestion(
  cycleStarts: string[],
  nextStart: string,
  answer: LengthPrior,
  keptLongCycles: string[]
): MissedLogQuestion | null {
  const ends = [...cycleStarts.slice(1), nextStart];
  const lengths = cycleStarts.map((start, i) => daysBetween(start, ends[i]));
  const kept = cycleStarts.map((start) => keptLongCycles.includes(start));
  const index = getMissedLogCandidates(lengths, answer, kept).at(-1);
  if (index === undefined) return null;
  // A storm a usual cycle after the start: the gap's length split into the 2 or 3 cycles it holds.
  const usual = usualWithout(lengths, index, answer) as number;
  const cyclesInside = Math.round(lengths[index] / usual);
  return {
    index,
    cycleStart: cycleStarts[index],
    nextStart: ends[index],
    likelyDay: addDays(cycleStarts[index], Math.round(lengths[index] / cyclesInside)),
  };
}

// Your cycles' question, in Orage's voice.
export const MISSED_LOG_COPY = {
  get title() {
    return t('missedLog.title');
  },
  body: (from: string, to: string, days: number) => t('missedLog.body', { from, to, count: days }),
  get add() {
    return t('cycles.addStorm');
  },
  get keep() {
    return t('missedLog.keep');
  },
};
