import { layoutMoodPile, MIN_SPACING } from '../moodPile';

const IDS = Array.from({ length: 19 }, (_, i) => `mood${i}`);
const WIDTH = 342;
const BUBBLE = 56;

describe('layoutMoodPile', () => {
  it('gives the same pile for the same seed, and another one for another day', () => {
    const a = layoutMoodPile(IDS, WIDTH, BUBBLE, '2026-06-10');
    expect(layoutMoodPile(IDS, WIDTH, BUBBLE, '2026-06-10')).toEqual(a);
    expect(layoutMoodPile(IDS, WIDTH, BUBBLE, '2026-06-11')).not.toEqual(a);
  });

  it('keeps every bubble inside the pile and far enough from the others to grab', () => {
    for (const seed of ['2026-01-01', '2026-06-10', '2026-09-28', 'x']) {
      const { spots, height } = layoutMoodPile(IDS, WIDTH, BUBBLE, seed);
      expect(spots.map((s) => s.id)).toEqual(IDS);
      for (const [i, s] of spots.entries()) {
        expect(s.x).toBeGreaterThanOrEqual(0);
        expect(s.x + BUBBLE).toBeLessThanOrEqual(WIDTH);
        expect(s.y).toBeGreaterThanOrEqual(0);
        expect(s.y + BUBBLE).toBeLessThanOrEqual(height);
        for (const other of spots.slice(i + 1)) {
          expect(Math.hypot(s.x - other.x, s.y - other.y)).toBeGreaterThanOrEqual(BUBBLE * MIN_SPACING);
        }
      }
    }
  });

  it('keeps the first moods in place when more are added', () => {
    const few = layoutMoodPile(IDS.slice(0, 12), WIDTH, BUBBLE, '2026-06-10');
    const all = layoutMoodPile(IDS, WIDTH, BUBBLE, '2026-06-10', 12);
    expect(all.spots.slice(0, 12)).toEqual(few.spots);
  });
});
