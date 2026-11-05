import { StyleSheet, View } from 'react-native';
import { act, create, ReactTestRenderer } from 'react-test-renderer';
import { sizes, typography } from '../../../theme';
import Badge from '../Badge';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

jest.mock('../../Icon', () => () => null);

// A small pill, sizes.badgeHeight tall (TEST_FINDINGS P23): rows that show one only sometimes
// (the Forecast calendar's day card, "Today") take that height, so they don't move.
it('is its label’s line and 2 above and below: sizes.badgeHeight', () => {
  let tree!: ReactTestRenderer;
  act(() => {
    tree = create(<Badge label="Today" icon="sun" />);
  });
  const style = StyleSheet.flatten(tree.root.findAllByType(View)[0].props.style);
  expect(style.height).toBeUndefined(); // grows with a large font
  expect(style.paddingVertical).toBe(2);
  expect(typography.label.lineHeight! + 2 * style.paddingVertical).toBe(sizes.badgeHeight);
  expect(sizes.iconSm + 2 * style.paddingVertical).toBeLessThanOrEqual(sizes.badgeHeight);
});
