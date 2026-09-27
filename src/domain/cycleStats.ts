import { CycleRecord, CycleSettings } from './types';
import { daysBetween } from './dateMath';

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

export interface LengthStats {
  mean: number;
  stdDeviation: number | null;
}

export function getLengthStats(lengths: number[]): LengthStats | null {
  if (lengths.length === 0) return null;
  const mean = lengths.reduce((sum, n) => sum + n, 0) / lengths.length;
  if (lengths.length < 2) return { mean, stdDeviation: null };

  const sumOfSquares = lengths.reduce((sum, n) => sum + (n - mean) ** 2, 0);
  const stdDeviation = Math.sqrt(sumOfSquares / (lengths.length - 1));
  return { mean, stdDeviation };
}

// Tighter window for a more consistent cycle, wider for a more variable one.
export function getVariationWindow(stdDeviation: number | null): number {
  if (stdDeviation !== null && stdDeviation < 1.5) return 1;
  return 2;
}

export interface EffectiveAverages {
  cycleLength: number;
  periodLength: number;
  variationWindow: number;
  isFromHistory: boolean;
}

export function getEffectiveAverages(
  history: CycleRecord[],
  currentPeriodStartDate: string,
  fallback: CycleSettings
): EffectiveAverages {
  const cycleLengths = getCycleLengths(history, currentPeriodStartDate);

  if (cycleLengths.length < MIN_CYCLES_FOR_STATS) {
    return {
      cycleLength: fallback.averageCycleLength,
      periodLength: fallback.averagePeriodLength,
      variationWindow: 2,
      isFromHistory: false,
    };
  }

  const cycleStats = getLengthStats(cycleLengths) as LengthStats;
  const periodStats = getLengthStats(getPeriodLengths(history));

  return {
    cycleLength: Math.round(cycleStats.mean),
    periodLength: periodStats ? Math.round(periodStats.mean) : fallback.averagePeriodLength,
    variationWindow: getVariationWindow(cycleStats.stdDeviation),
    isFromHistory: true,
  };
}
