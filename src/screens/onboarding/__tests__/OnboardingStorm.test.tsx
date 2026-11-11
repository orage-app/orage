jest.mock('react-native-mmkv', () => {
  const { createMockMMKV } = jest.requireActual('react-native-mmkv/lib/createMMKV/createMockMMKV');
  return { createMMKV: () => createMockMMKV() };
});
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));
jest.mock('../../../components/backup/useRestoreFromFile', () => ({
  useRestoreFromFile: () => ({ choose: () => {}, sheets: null }),
}));
jest.mock('../../../components/Icon', () => () => null);

import { act, create, ReactTestRenderer } from 'react-test-renderer';
import { Button, Chip, PressableScale } from '../../../components/ui';
import { formatLongDate, getTodayISO } from '../../../domain/dateMath';
import { t } from '../../../i18n';
import OnboardingScreen from '../OnboardingScreen';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const buttons = (tree: ReactTestRenderer) => tree.root.findAllByType(PressableScale);
const byLabel = (tree: ReactTestRenderer, label: string) =>
  buttons(tree).filter((node) => node.props.accessibilityLabel === label);
const endField = (tree: ReactTestRenderer) =>
  buttons(tree).find((node) => String(node.props.accessibilityLabel).startsWith(`${t('stormForm.ended')}, `))!;

// The first question uses the storm sheet's fields: "Not ended yet" is an "×" in Ended, never a
// chip row under the fields (phone round, 2026-11-11).
describe('Onboarding, the storm question', () => {
  it('has no "Not ended yet" chip and clears a picked end with the ×', () => {
    let tree!: ReactTestRenderer;
    act(() => {
      tree = create(<OnboardingScreen />);
    });
    act(() => tree.root.findAllByType(Button).find((b) => b.props.label === t('onboarding.begin'))!.props.onPress());

    const notEndedChips = () => tree.root.findAllByType(Chip).filter((c) => c.props.label === t('stormForm.notEnded'));
    expect(notEndedChips()).toHaveLength(0);
    expect(endField(tree).props.accessibilityLabel).toBe(`${t('stormForm.ended')}, ${t('stormForm.notEnded')}`);
    expect(byLabel(tree, t('stormForm.clearEnd'))).toHaveLength(0);

    // Today is the start; pick it as the end too, then clear it.
    const today = byLabel(tree, formatLongDate(getTodayISO()))[0];
    act(() => endField(tree).props.onPress());
    act(() => today.props.onPress());
    expect(byLabel(tree, t('stormForm.clearEnd'))).toHaveLength(1);
    act(() => byLabel(tree, t('stormForm.clearEnd'))[0].props.onPress());
    expect(endField(tree).props.accessibilityLabel).toBe(`${t('stormForm.ended')}, ${t('stormForm.notEnded')}`);
    expect(notEndedChips()).toHaveLength(0);
    act(() => tree.unmount()); // the sky's crossfade would otherwise update after the test
  });
});
