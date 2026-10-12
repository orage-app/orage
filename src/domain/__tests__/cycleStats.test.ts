import { CycleRecord, CycleSettings } from '../types';
import { getCycleLengths, getEffectiveAverages, getPeriodLengths } from '../cycleStats';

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

describe('getEffectiveAverages', () => {
  const fallback: CycleSettings = { averageCycleLength: 30, averagePeriodLength: 6 };
  const starts = (...dates: string[]): CycleRecord[] => dates.map((periodStartDate) => ({ periodStartDate }));

  it('starts from the onboarding answer, with a range of a few days either side', () => {
    const averages = getEffectiveAverages([], '2026-01-01', fallback);
    expect(averages).toMatchObject({ cycleLength: 30, periodLength: 6, isFromHistory: false });
    expect(averages.earliestLength).toBeLessThan(28);
    expect(averages.latestLength).toBeGreaterThan(32);
    expect(averages.variationWindow).toBe(averages.latestLength - averages.cycleLength);
  });

  it('moves towards the logged cycles before there are three', () => {
    const averages = getEffectiveAverages(starts('2026-01-01', '2026-01-29'), '2026-02-26', fallback);
    expect(averages.cycleLength).toBe(29); // two 28s against an answer of 30
    expect(averages.isFromHistory).toBe(false);
  });

  it('follows the logged cycles once there are three, and narrows the range', () => {
    const history: CycleRecord[] = [
      { periodStartDate: '2025-11-01', periodEndDate: '2025-11-05' },
      { periodStartDate: '2025-11-29', periodEndDate: '2025-12-03' },
      { periodStartDate: '2025-12-27', periodEndDate: '2025-12-31' },
    ];
    const averages = getEffectiveAverages(history, '2026-01-24', fallback);
    expect(averages).toMatchObject({ cycleLength: 28, periodLength: 5, isFromHistory: true });
    expect(averages.latestLength - averages.earliestLength).toBeLessThan(
      getEffectiveAverages([], '2026-01-24', fallback).latestLength - getEffectiveAverages([], '2026-01-24', fallback).earliestLength
    );
  });

  it('keeps the onboarding storm length while no storm end is logged', () => {
    const averages = getEffectiveAverages(starts('2025-11-01', '2025-11-29', '2025-12-27'), '2026-01-24', fallback);
    expect(averages.cycleLength).toBe(28);
    expect(averages.periodLength).toBe(fallback.averagePeriodLength);
  });

  it('gives varying cycles a wider range', () => {
    const steady = getEffectiveAverages(starts('2025-11-01', '2025-11-29', '2025-12-27'), '2026-01-24', fallback);
    const varying = getEffectiveAverages(starts('2025-11-01', '2025-11-23', '2025-12-27'), '2026-01-24', fallback); // 22, 34, 28
    expect(varying.latestLength - varying.earliestLength).toBeGreaterThan(steady.latestLength - steady.earliestLength);
  });

  it('starts wide from ~29 days for "It varies a lot"', () => {
    const answer = getEffectiveAverages([], '2026-01-01', fallback);
    const varies = getEffectiveAverages([], '2026-01-01', { ...fallback, cycleVaries: true });
    expect(varies.cycleLength).toBe(29);
    expect(varies.latestLength - varies.earliestLength).toBeGreaterThan(answer.latestLength - answer.earliestLength);
  });

  it('never caps a long cycle', () => {
    const averages = getEffectiveAverages(starts('2025-01-01', '2025-05-01', '2025-08-29'), '2025-12-27', fallback);
    expect(averages.cycleLength).toBeGreaterThan(115);
  });
});
