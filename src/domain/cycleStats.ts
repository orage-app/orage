import { CycleRecord, CycleSettings } from './types';
import { daysBetween } from './dateMath';
import {
  ANSWER_WEIGHT,
  estimateCycleLength,
  estimateStormLength,
  LengthPrior,
  POPULATION_SPREAD,
  VARIES_PRIOR,
} from './cycleModel';
import { getMissedLogCandidates } from './missedLog';

export const MIN_CYCLES_FOR_STATS = 3;

// Gaps between consecutive starts. A gap of 0 days or less can't be a real cycle (the storm
// rules in stormLog.ts prevent it), so it's skipped rather than dragging the average down.
export function getCycleLengths(history: CycleRecord[], currentPeriodStartDate: string): number[] {
  const starts = [...history.map((c) => c.periodStartDate), currentPeriodStartDate];
  const lengths: number[] = [];
  for (let i = 0; i < starts.length - 1; i++) {
    const length = daysBetween(starts[i], starts[i + 1]);
    if (length > 0) lengths.push(length);
  }
  return lengths;
}

export function getPeriodLengths(history: CycleRecord[]): number[] {
  return history
    .filter((record): record is CycleRecord & { periodEndDate: string } => Boolean(record.periodEndDate))
    .map((record) => daysBetween(record.periodStartDate, record.periodEndDate) + 1)
    .filter((length) => length > 0);
}

export interface EffectiveAverages {
  cycleLength: number; // expected length, days
  periodLength: number;
  variationWindow: number; // days after the expected start that are still on time ("late" after them)
  earliestLength: number; // the range of lengths the forecast expects (~80% of real ones), days
  latestLength: number; // = cycleLength + variationWindow
  isFromHistory: boolean; // enough logged cycles that the onboarding answer no longer leads
}

// The onboarding answer as the model's starting point (cycleModel.ts).
export function getAnswerPrior(settings: CycleSettings): LengthPrior {
  if (settings.cycleVaries) return VARIES_PRIOR;
  return { length: settings.averageCycleLength, weight: ANSWER_WEIGHT, spread: POPULATION_SPREAD };
}

// The forecast's lengths, from the logged cycles and storms blended with the onboarding answer.
export function getEffectiveAverages(
  history: CycleRecord[],
  currentPeriodStartDate: string,
  settings: CycleSettings
): EffectiveAverages {
  const cycleLengths = getCycleLengths(history, currentPeriodStartDate);
  const prior = getAnswerPrior(settings);
  // A cycle that may hide a missed log counts half until the person answers (missedLog.ts).
  const kept = history.map((c) => settings.keptLongCycles?.includes(c.periodStartDate) ?? false);
  const unsure = new Set(cycleLengths.length === history.length ? getMissedLogCandidates(cycleLengths, prior, kept) : []);
  const estimate = estimateCycleLength(cycleLengths, prior, cycleLengths.map((_, i) => (unsure.has(i) ? 0.5 : 1)));
  const cycleLength = Math.max(1, Math.round(estimate.centre));
  // Whole days, never collapsing onto the expected day.
  const earliestLength = Math.max(1, Math.min(cycleLength - 1, Math.floor(estimate.low + 1e-9)));
  const latestLength = Math.max(cycleLength + 1, Math.ceil(estimate.high - 1e-9));

  return {
    cycleLength,
    periodLength: estimateStormLength(getPeriodLengths(history), settings.averagePeriodLength),
    variationWindow: latestLength - cycleLength,
    earliestLength,
    latestLength,
    isFromHistory: cycleLengths.length >= MIN_CYCLES_FOR_STATS,
  };
}
