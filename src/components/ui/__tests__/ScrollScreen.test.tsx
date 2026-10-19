import { Text } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { act, create, ReactTestRenderer } from 'react-test-renderer';
import { gradients } from '../../../theme';
import { ScrollScreen } from '../ScreenBackground';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const mockInsets = { top: 24, right: 0, bottom: 0, left: 0 };
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => mockInsets }));

function render(statusBarBackdrop: boolean) {
  let tree!: ReactTestRenderer;
  act(() => {
    tree = create(
      <ScrollScreen gradient={gradients.settings} statusBarBackdrop={statusBarBackdrop}>
        <Text>Row</Text>
      </ScrollScreen>
    );
  });
  return tree;
}

// TEST_FINDINGS E1: Settings' rows scrolled under the clock.
describe('ScrollScreen status bar backdrop', () => {
  it('covers the status bar in the gradient’s top colour, fading out below it', () => {
    const [, strip] = render(true).root.findAllByType(LinearGradient); // the first is the page's gradient
    const top = gradients.settings.colors[0];
    expect(strip.props.colors).toEqual([top, top, `${top}00`]);
    const style = Object.assign({}, ...[strip.props.style].flat());
    expect(style).toMatchObject({ position: 'absolute', top: 0, pointerEvents: 'none' });
    expect(style.height).toBeGreaterThan(mockInsets.top);
    expect(strip.props.locations[1]).toBeCloseTo(mockInsets.top / style.height);
  });

  it('is off by default (Home and Season keep their sky up there)', () => {
    expect(render(false).root.findAllByType(LinearGradient)).toHaveLength(1);
  });

  it('every gradient starts on a 6-digit hex, so the fade can append its alpha', () => {
    const all = [gradients.settings, gradients.forecast, ...Object.values(gradients.season)];
    for (const g of all) expect(g.colors[0]).toMatch(/^#[0-9a-f]{6}$/i);
  });
});
