import { act, create, ReactTestRenderer } from 'react-test-renderer';
import { Path } from 'react-native-svg';
import { colors, sizes, spacing } from '../../../theme';
import TodayRing, { TODAY_RING_PATH, TODAY_RING_VIEWBOX } from '../TodayRing';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

type Point = [number, number];

// Each outline of the ring (its outer and inner edge) as points along it: the path's M, L, C and Z.
function outlines(d: string, steps = 50): Point[][] {
  return d
    .split('M')
    .filter(Boolean)
    .map((part) => {
      const out: Point[] = [];
      for (const [, command, args] of part.matchAll(/([LCZ]?)([^LCZ]*)/g)) {
        const n = args.match(/-?\d*\.?\d+/g)?.map(Number) ?? [];
        if (!out.length) out.push([n[0], n[1]]);
        else if (command === 'L') out.push([n[0], n[1]]);
        else if (command === 'C') {
          const p0 = out[out.length - 1];
          const [p1, p2, p3]: Point[] = [[n[0], n[1]], [n[2], n[3]], [n[4], n[5]]];
          for (let s = 1; s <= steps; s++) {
            const t = s / steps;
            const u = 1 - t;
            const at = (k: 0 | 1) => u * u * u * p0[k] + 3 * u * u * t * p1[k] + 3 * u * t * t * p2[k] + t * t * t * p3[k];
            out.push([at(0), at(1)]);
          }
        }
      }
      return out;
    });
}

describe('TodayRing', () => {
  const [outer, inner] = outlines(TODAY_RING_PATH);
  const { width, height } = TODAY_RING_VIEWBOX;

  it('draws the ring filled in navy, like the hand-drawn icons', () => {
    let tree!: ReactTestRenderer;
    act(() => {
      tree = create(<TodayRing />);
    });
    expect(tree.root.findByType(Path).props).toMatchObject({ d: TODAY_RING_PATH, fill: colors.handAccent });
  });

  it('is one ring: an outer edge with the inner one inside it', () => {
    expect(outlines(TODAY_RING_PATH)).toHaveLength(2);
    const span = (points: Point[], k: 0 | 1) => Math.max(...points.map((p) => p[k])) - Math.min(...points.map((p) => p[k]));
    expect(span(inner, 0)).toBeLessThan(span(outer, 0));
    expect(span(inner, 1)).toBeLessThan(span(outer, 1));
  });

  it('stays inside its box', () => {
    for (const [x, y] of outer) {
      expect(x).toBeGreaterThanOrEqual(0);
      expect(x).toBeLessThanOrEqual(width);
      expect(y).toBeGreaterThanOrEqual(0);
      expect(y).toBeLessThanOrEqual(height);
    }
  });

  it('never cuts into a picked today’s circle, inset inside it in the storm calendar', () => {
    const fillRadius = sizes.calendarDay / 2 - spacing.xs;
    for (const [x, y] of inner) {
      const dx = (x / width - 0.5) * sizes.calendarDay;
      const dy = (y / height - 0.5) * sizes.calendarDay;
      expect(Math.hypot(dx, dy)).toBeGreaterThan(fillRadius);
    }
  });
});
