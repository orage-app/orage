import { act, ReactTestRenderer } from 'react-test-renderer';
import { createMounted, unmountAll } from '../../../testing/mounted';
import { LinearGradient, Rect, Stop } from 'react-native-svg';
import { palette, skyVeil, skyWash } from '../../../theme';
import SkyHeader from '../SkyHeader';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
afterEach(unmountAll);

jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 24, right: 0, bottom: 0, left: 0 }),
}));

function render(veil?: 'flat' | 'wash') {
  let tree!: ReactTestRenderer;
  act(() => {
    tree = createMounted(<SkyHeader painting="day-07-a" season="winter" veil={veil} />);
  });
  return tree;
}

// The rect laid over the painting (the other rect fills the fade mask).
const veilOf = (tree: ReactTestRenderer) => tree.root.findAllByType(Rect).at(-1)!.props.fill;

describe('SkyHeader veil', () => {
  it('is the season’s flat veil by default (Welcome)', () => {
    const tree = render();
    expect(veilOf(tree)).toBe(skyVeil.winter);
    expect(tree.root.findAllByType(LinearGradient)).toHaveLength(1); // the fade only
  });

  // The user's Figma (2026-10-22): Home and Season, the same wash in every season.
  it('can be the diagonal wash: clear at the top right, white behind the title', () => {
    const tree = render('wash');
    const wash = tree.root.findAllByType(LinearGradient).find((g) => g.props.id.endsWith('-wash'))!;
    expect(veilOf(tree)).toBe(`url(#${wash.props.id})`);
    expect(wash.props.gradientUnits).toBe('userSpaceOnUse');
    expect(wash.props.x1).toBeGreaterThan(wash.props.x2); // from the right…
    expect(wash.props.y1).toBeLessThan(wash.props.y2); // …at the top, down to the bottom left
    const stops = wash.findAllByType(Stop).map((s) => [s.props.offset, s.props.stopOpacity, s.props.stopColor]);
    expect(stops).toEqual(skyWash.stops.map((s) => [s.offset, s.opacity, palette.white]));
  });
});
