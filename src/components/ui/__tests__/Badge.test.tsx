import { StyleSheet, View } from 'react-native';
import { act, create, ReactTestRenderer } from 'react-test-renderer';
import { typography } from '../../../theme';
import Badge from '../Badge';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

jest.mock('../../Icon', () => () => null);

// As tall as the line of text beside it (TEST_FINDINGS P23): "Today" next to the Forecast
// calendar's date made the day card 12 taller on today, and its content slid on picking another day.
it('is no taller than a line of text', () => {
  let tree!: ReactTestRenderer;
  act(() => {
    tree = create(<Badge label="Today" icon="sun" />);
  });
  const style = StyleSheet.flatten(tree.root.findAllByType(View)[0].props.style);
  expect(style.minHeight).toBe(typography.bodyStrong.lineHeight);
  expect(style.height).toBeUndefined();
  expect(style.paddingVertical ?? style.padding ?? 0).toBe(0);
  expect(typography.label.lineHeight).toBeLessThanOrEqual(style.minHeight as number);
});
