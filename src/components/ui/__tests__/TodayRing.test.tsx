import { act, create, ReactTestRenderer } from 'react-test-renderer';
import { Path } from 'react-native-svg';
import { colors, sizes, spacing } from '../../../theme';
import TodayRing, { TODAY_RING_PATH } from '../TodayRing';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

type Point = [number, number];

// The ring's points, along each of its curves (an M then cubic C segments, in a 100 × 100 box).
function sample(d: string, steps = 50): Point[] {
  const numbers = d.match(/-?\d+(\.\d+)?/g)!.map(Number);
  const points: Point[] = [];
  for (let i = 0; i < numbers.length; i += 2) points.push([numbers[i], numbers[i + 1]]);
  const out: Point[] = [points[0]];
  for (let i = 1; i + 2 < points.length; i += 3) {
    const [p0, p1, p2, p3] = [points[i - 1], points[i], points[i + 1], points[i + 2]];
    for (let s = 1; s <= steps; s++) {
      const t = s / steps;
      const u = 1 - t;
      const at = (k: 0 | 1) => u * u * u * p0[k] + 3 * u * u * t * p1[k] + 3 * u * t * t * p2[k] + t * t * t * p3[k];
      out.push([at(0), at(1)]);
    }
  }
  return out;
}

describe('TodayRing', () => {
  const points = sample(TODAY_RING_PATH);

  it('draws one navy pen line, as wide as the other sketched lines at any size', () => {
    let tree!: ReactTestRenderer;
    act(() => {
      tree = create(<TodayRing />);
    });
    const path = tree.root.findByType(Path);
    expect(path.props).toMatchObject({
      d: TODAY_RING_PATH,
      fill: 'none',
      stroke: colors.handAccent,
      strokeWidth: sizes.sketchStroke,
      strokeLinecap: 'round',
      vectorEffect: 'non-scaling-stroke',
    });
  });

  it('is a loop drawn by hand: its end runs past its start, a little above it', () => {
    const start = points[0];
    const end = points[points.length - 1];
    expect(end[0]).toBeLessThan(start[0] - 20);
    expect(end[1]).toBeLessThan(start[1]);
    // It goes all the way round: as far left, right and down as up.
    const xs = points.map((p) => p[0]);
    const ys = points.map((p) => p[1]);
    expect(Math.min(...xs)).toBeLessThan(10);
    expect(Math.max(...xs)).toBeGreaterThan(90);
    expect(Math.max(...ys)).toBeGreaterThan(90);
  });

  it('stays inside its box with its stroke, even in the storm calendar’s small day', () => {
    // Half the stroke, in box units, at the smallest day it's drawn on.
    const margin = (sizes.sketchStroke / 2) * (100 / sizes.calendarDay);
    for (const [x, y] of points) {
      expect(x).toBeGreaterThanOrEqual(margin);
      expect(x).toBeLessThanOrEqual(100 - margin);
      expect(y).toBeGreaterThanOrEqual(margin);
      expect(y).toBeLessThanOrEqual(100 - margin);
    }
  });

  it('never cuts into a picked today’s circle, inset inside it in the storm calendar', () => {
    const scale = sizes.calendarDay / 100;
    const fillRadius = sizes.calendarDay / 2 - spacing.xs;
    for (const [x, y] of points) {
      const distance = Math.hypot((x - 50) * scale, (y - 50) * scale);
      expect(distance - sizes.sketchStroke / 2).toBeGreaterThan(fillRadius);
    }
  });
});
