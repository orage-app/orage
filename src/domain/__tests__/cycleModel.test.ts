import {
  estimateCycleLength,
  estimateLateLength,
  estimateStormLength,
  LengthPrior,
  POPULATION_SPREAD,
  VARIES_PRIOR,
} from '../cycleModel';

const answer = (length: number): LengthPrior => ({ length, weight: 2, spread: POPULATION_SPREAD });
const days = (n: number) => Math.round(n);
const regular = [28, 27, 29, 28, 28, 30, 27, 28, 29, 28];

describe('estimateCycleLength', () => {
  it('starts from the onboarding answer, a few days either side', () => {
    const e = estimateCycleLength([], answer(28));
    expect(days(e.centre)).toBe(28);
    expect(e.low).toBeLessThan(25);
    expect(e.high).toBeGreaterThan(31);
  });

  it('lets the logged cycles take over from the answer within a few cycles', () => {
    expect(days(estimateCycleLength([28, 28, 28], answer(30)).centre)).toBe(28);
  });

  it('keeps a regular person around their usual length with a narrow range', () => {
    const e = estimateCycleLength(regular, answer(28));
    expect(days(e.centre)).toBe(28);
    expect(e.pattern).toBe('steady');
    expect(e.high - e.low).toBeGreaterThan(2.5);
    expect(e.high - e.low).toBeLessThan(9);
  });

  it('never narrows below about a day either side', () => {
    const e = estimateCycleLength(Array(12).fill(28), answer(28));
    expect(e.high - e.centre).toBeGreaterThanOrEqual(1);
    expect(e.centre - e.low).toBeGreaterThanOrEqual(1);
  });

  it('is not moved by one very long cycle', () => {
    const e = estimateCycleLength([...regular, 125, 28, 27], answer(28));
    expect(days(e.centre)).toBe(28);
    expect(e.newNormal).toBe(false);
  });

  it('is not moved by a missed log (one gap of two cycles)', () => {
    expect(days(estimateCycleLength([...regular, 56, 28], answer(28)).centre)).toBe(28);
  });

  it('watches after two changed cycles: same centre, range widened to them', () => {
    const e = estimateCycleLength([...regular, 120, 118], answer(28));
    expect(days(e.centre)).toBe(28);
    expect(e.watching).toBe(true);
    expect(e.high).toBeGreaterThanOrEqual(118);
  });

  it('takes a new normal after three changed cycles', () => {
    // Seen as shifting, old cycles fade fast, so the forecast is already on the new normal.
    const e = estimateCycleLength([...regular, 120, 118, 124], answer(28));
    expect(e.pattern).toBe('shifting');
    expect(e.centre).toBeGreaterThan(110);
    expect(e.centre).toBeLessThan(130);
  });

  it('calms down when two long cycles are followed by usual ones', () => {
    const e = estimateCycleLength([...regular, 60, 61, 28, 29], answer(28));
    expect(days(e.centre)).toBe(28);
    expect(e.newNormal).toBe(false);
    expect(e.watching).toBe(false);
  });

  it('learns a long cycle from the start, with no cap and a range in weeks', () => {
    const e = estimateCycleLength([118, 125, 110, 130, 121], answer(120));
    expect(e.centre).toBeGreaterThan(115);
    expect(e.centre).toBeLessThan(125);
    expect(e.high - e.low).toBeGreaterThan(14);
  });

  it('follows the return to usual after a birth', () => {
    expect(days(estimateCycleLength([52, 40, 34, 28, 29, 28, 27], answer(28)).centre)).toBe(28);
  });

  it('gives a varying person a wider range than a regular one', () => {
    const varying = estimateCycleLength([26, 38, 30, 24, 35, 29, 41, 27], answer(32));
    const steady = estimateCycleLength(regular, answer(28));
    expect(varying.high - varying.low).toBeGreaterThan(2 * (steady.high - steady.low));
  });

  it('measures change in proportions: 10% off weighs the same at 28 and at 120 days', () => {
    const short = estimateCycleLength([28, 28, 28, 28, 28, 30.8], answer(28));
    const long = estimateCycleLength([120, 120, 120, 120, 120, 132], answer(120));
    expect(short.centre / 28).toBeCloseTo(long.centre / 120, 3);
  });

  it('"It varies a lot" starts from ~29 days with a wide range', () => {
    const e = estimateCycleLength([], VARIES_PRIOR);
    expect(days(e.centre)).toBe(29);
    expect(e.high - e.low).toBeGreaterThan(15);
  });
});

// TEST_FINDINGS P6 (2026-10-19): the next storm's range for steady cycles stays a few days wide.
// (The ~15 grey days seen on the phone were the Calendar's band for storms months ahead, now hidden.)
describe('estimateCycleLength — range for steady cycles', () => {
  const width = (lengths: number[]) => {
    const e = estimateCycleLength(lengths, answer(28));
    return Math.ceil(e.high - 1e-9) - Math.floor(e.low + 1e-9);
  };

  it('is at most 6 days with 3 cycles', () => {
    expect(width([28, 28, 28])).toBeLessThanOrEqual(6);
    expect(width([27, 28, 29])).toBeLessThanOrEqual(6);
  });

  it('narrows to 4 days as identical cycles come in', () => {
    expect(width([28, 28, 28, 28, 28, 28])).toBeLessThanOrEqual(4);
    expect(width(Array(12).fill(28))).toBeLessThanOrEqual(4);
  });
});

describe('estimateStormLength', () => {
  it('is the onboarding answer before any storm end is logged', () => {
    expect(estimateStormLength([], 6)).toBe(6);
  });

  it('follows the logged storms', () => {
    expect(estimateStormLength([4, 4, 5, 4], 6)).toBe(4);
  });

  it('only reads the last six storms', () => {
    expect(estimateStormLength([7, 7, 7, 7, 7, 7, 4, 4, 4, 4, 4, 4], 7)).toBe(4);
  });

  it('is not moved by one unusual storm', () => {
    expect(estimateStormLength([5, 5, 5, 10, 5], 5)).toBe(5);
  });
});

describe('estimateStormLength — the answer fades', () => {
  it('keeps the answer against a single logged storm, follows two', () => {
    expect(estimateStormLength([4], 5)).toBe(5);
    expect(estimateStormLength([4, 4], 5)).toBe(4);
  });
});

describe('estimateLateLength', () => {
  it('pushes a regular person gently past today when no cycle ever ran this long', () => {
    const e = estimateLateLength(regular, 28, 32, 40);
    expect(e.length).toBe(42);
    expect(e.high).toBeGreaterThan(e.length);
  });

  it('follows the person\'s own longer cycles', () => {
    const e = estimateLateLength([28, 45, 29, 44, 28, 46], 29, 35, 40);
    expect(e.length).toBeGreaterThanOrEqual(44);
    expect(e.length).toBeLessThanOrEqual(46);
  });

  it('is not taken over by a single old long cycle', () => {
    expect(estimateLateLength([125, ...regular], 28, 32, 40).length).toBeLessThan(50);
  });

  it('pushes further for long, varying cycles', () => {
    expect(estimateLateLength([110, 130, 120], 120, 145, 150).length).toBeGreaterThanOrEqual(160);
  });

  it('never expects the storm before tomorrow', () => {
    for (const minLength of [33, 40, 60, 200]) {
      expect(estimateLateLength(regular, 28, 32, minLength).length).toBeGreaterThan(minLength);
    }
  });
});
