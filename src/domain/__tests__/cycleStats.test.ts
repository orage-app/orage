import { CycleRecord, CycleSettings } from '../types';
import {
  MIN_CYCLES_FOR_STATS,
  getCycleLengths,
  getEffectiveAverages,
  getLengthStats,
  getPeriodLengths,
  getVariationWindow,
} from '../cycleStats';

describe('getCycleLengths', () => {
  it('returns the gaps between consecutive starts, ending at the current cycle', () => {
    const history: CycleRecord[] = [{ periodStartDate: '2026-01-01' }, { periodStartDate: '2026-01-29' }];
    expect(getCycleLengths(history, '2026-02-26')).toEqual([28, 28]);
  });

  it('returns an empty array with no history', () => {
    expect(getCycleLengths([], '2026-01-01')).toEqual([]);
  });
});

describe('getPeriodLengths', () => {
  it('counts inclusive start-to-end spans, skipping unconfirmed stops', () => {
    const history: CycleRecord[] = [
      { periodStartDate: '2026-01-01', periodEndDate: '2026-01-05' }, // 5 days inclusive
      { periodStartDate: '2026-01-29' }, // never confirmed stopped
      { periodStartDate: '2026-02-26', periodEndDate: '2026-03-01' }, // 4 days inclusive
    ];
    expect(getPeriodLengths(history)).toEqual([5, 4]);
  });
});

describe('getLengthStats', () => {
  it('returns null for an empty list', () => {
    expect(getLengthStats([])).toBeNull();
  });

  it('returns a null stdDeviation for a single sample', () => {
    expect(getLengthStats([28])).toEqual({ mean: 28, stdDeviation: null });
  });

  it('computes mean and sample stdDeviation for multiple samples', () => {
    expect(getLengthStats([28, 28, 28])).toEqual({ mean: 28, stdDeviation: 0 });
    expect(getLengthStats([26, 30, 28])).toEqual({ mean: 28, stdDeviation: 2 });
  });
});

describe('getVariationWindow', () => {
  it('tightens to 1 day for a consistent cycle', () => {
    expect(getVariationWindow(0)).toBe(1);
    expect(getVariationWindow(1.4)).toBe(1);
  });

  it('widens to 2 days for a variable or unknown cycle', () => {
    expect(getVariationWindow(1.5)).toBe(2);
    expect(getVariationWindow(2)).toBe(2);
    expect(getVariationWindow(null)).toBe(2);
  });
});

describe('getEffectiveAverages', () => {
  const fallback: CycleSettings = { averageCycleLength: 30, averagePeriodLength: 6 };

  it('falls back to the onboarding estimate below MIN_CYCLES_FOR_STATS', () => {
    const history: CycleRecord[] = [{ periodStartDate: '2026-01-01' }, { periodStartDate: '2026-01-29' }];
    expect(history.length).toBeLessThan(MIN_CYCLES_FOR_STATS);

    expect(getEffectiveAverages(history, '2026-02-26', fallback)).toEqual({
      cycleLength: 30,
      periodLength: 6,
      variationWindow: 2,
      isFromHistory: false,
    });
  });

  it('uses historical mean and a tightened window once enough consistent history exists', () => {
    const history: CycleRecord[] = [
      { periodStartDate: '2025-11-01', periodEndDate: '2025-11-05' },
      { periodStartDate: '2025-11-29', periodEndDate: '2025-12-03' },
      { periodStartDate: '2025-12-27', periodEndDate: '2025-12-31' },
    ];

    expect(getEffectiveAverages(history, '2026-01-24', fallback)).toEqual({
      cycleLength: 28,
      periodLength: 5,
      variationWindow: 1,
      isFromHistory: true,
    });
  });

  it('falls back only for periodLength when cycle history exists without confirmed stops', () => {
    const history: CycleRecord[] = [
      { periodStartDate: '2025-11-01' },
      { periodStartDate: '2025-11-29' },
      { periodStartDate: '2025-12-27' },
    ];

    const result = getEffectiveAverages(history, '2026-01-24', fallback);
    expect(result.isFromHistory).toBe(true);
    expect(result.cycleLength).toBe(28);
    expect(result.periodLength).toBe(fallback.averagePeriodLength);
  });

  it('widens the variation window once cycle lengths become inconsistent', () => {
    const history: CycleRecord[] = [
      { periodStartDate: '2025-11-01' },
      { periodStartDate: '2025-11-27' }, // 26
      { periodStartDate: '2025-12-27' }, // 30
    ];
    // next gap (current - last history start) = 28, giving lengths [26, 30, 28]
    expect(getEffectiveAverages(history, '2026-01-24', fallback).variationWindow).toBe(2);
  });
});
