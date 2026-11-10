import { getIllustrationIndex } from '../illustration';

describe('getIllustrationIndex', () => {
  it('always returns 0 when there is only one illustration', () => {
    expect(getIllustrationIndex(0, 1)).toBe(0);
    expect(getIllustrationIndex(0.5, 1)).toBe(0);
    expect(getIllustrationIndex(1, 1)).toBe(0);
  });

  it('maps progress 0 to the first index', () => {
    expect(getIllustrationIndex(0, 8)).toBe(0);
  });

  it('maps progress 1 to the last index', () => {
    expect(getIllustrationIndex(1, 8)).toBe(7);
  });

  it('rounds mid-range progress to the nearest index', () => {
    expect(getIllustrationIndex(0.5, 3)).toBe(1);
  });

  it('clamps out-of-range progress instead of throwing or overshooting', () => {
    expect(getIllustrationIndex(-1, 5)).toBe(0);
    expect(getIllustrationIndex(2, 5)).toBe(4);
  });
});
