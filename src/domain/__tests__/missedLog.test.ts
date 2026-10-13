import { estimateCycleLength } from '../cycleModel';
import { getEffectiveAverages } from '../cycleStats';
import { addDays } from '../dateMath';
import { CLINICAL_WORDS } from '../clinicalWords';
import { getMissedLogCandidates, getMissedLogQuestion, MISSED_LOG_COPY } from '../missedLog';
import { CycleRecord } from '../types';

const answer = { length: 28, weight: 2, spread: 0.09 };

// Starts from Jan 1 for the given lengths; the last start is the current cycle's.
function startsFor(lengths: number[]): string[] {
  const starts = ['2026-01-01'];
  for (const length of lengths) starts.push(addDays(starts[starts.length - 1], length));
  return starts;
}

describe('getMissedLogCandidates', () => {
  it('finds a cycle about twice the usual among steady ones', () => {
    expect(getMissedLogCandidates([28, 27, 29, 56, 28, 28], answer)).toEqual([3]);
  });

  it('finds one about three times the usual', () => {
    expect(getMissedLogCandidates([28, 27, 29, 28, 85, 28], answer)).toEqual([4]);
  });

  it('leaves a long cycle that is no multiple of the usual', () => {
    expect(getMissedLogCandidates([28, 27, 29, 42, 28, 28], answer)).toEqual([]);
  });

  it('never asks when the other cycles vary', () => {
    expect(getMissedLogCandidates([26, 38, 30, 64, 23, 35, 29], answer)).toEqual([]);
  });

  it('never asks about long cycles', () => {
    expect(getMissedLogCandidates([60, 62, 120, 61, 59], answer)).toEqual([]);
  });

  it('waits for enough cycles to know the usual', () => {
    expect(getMissedLogCandidates([28, 56, 28], answer)).toEqual([]);
  });

  it('skips a cycle the person said was just long', () => {
    expect(getMissedLogCandidates([28, 27, 29, 56, 28, 28], answer, [false, false, false, true])).toEqual([]);
  });
});

describe('getMissedLogQuestion', () => {
  const lengths = [28, 27, 29, 56, 28, 28];
  const starts = startsFor(lengths);

  it('asks about the most recent one, with the day a storm would likely have come', () => {
    expect(getMissedLogQuestion(starts.slice(0, -1), starts[starts.length - 1], answer, [])).toEqual({
      index: 3,
      cycleStart: starts[3],
      nextStart: starts[4],
      likelyDay: addDays(starts[3], 28),
    });
  });

  it('is gone once answered "No, it was just long"', () => {
    expect(getMissedLogQuestion(starts.slice(0, -1), starts[starts.length - 1], answer, [starts[3]])).toBeNull();
  });
});

describe('a possible missed log in the forecast', () => {
  const settings = { averageCycleLength: 28, averagePeriodLength: 5 };
  const starts = startsFor([28, 27, 29, 56, 28, 28]);
  const history: CycleRecord[] = starts.slice(0, -1).map((periodStartDate) => ({ periodStartDate }));

  it('keeps the forecast on the usual length, asked or answered', () => {
    const current = starts[starts.length - 1];
    expect(getEffectiveAverages(history, current, settings).cycleLength).toBe(28);
    expect(getEffectiveAverages(history, current, { ...settings, keptLongCycles: [starts[3]] }).cycleLength).toBe(28);
  });
});

describe('estimateCycleLength — counts', () => {
  it('lets a cycle counted half pull the middle less', () => {
    const lengths = [30, 30, 30, 32, 32, 32];
    const full = estimateCycleLength(lengths, answer).centre;
    const halved = estimateCycleLength(lengths, answer, [1, 1, 1, 0.5, 0.5, 0.5]).centre;
    expect(halved).toBeLessThan(full);
  });
});

describe('MISSED_LOG_COPY', () => {
  it('stays in the weather voice', () => {
    const texts = [MISSED_LOG_COPY.title, MISSED_LOG_COPY.body('Mar 3', 'Apr 28', 56), MISSED_LOG_COPY.add, MISSED_LOG_COPY.keep];
    for (const text of texts) expect(text).not.toMatch(CLINICAL_WORDS);
  });
});
