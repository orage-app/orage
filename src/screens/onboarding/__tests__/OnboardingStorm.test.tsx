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
const mockSheet = { presented: 0 };
jest.mock('../../../components/ui/SheetModal', () => {
  const { View } = jest.requireActual('react-native');
  const SheetModal = ({ sheetRef, children }: { sheetRef: { current: unknown }; children: unknown }) => {
    sheetRef.current = { present: () => (mockSheet.presented += 1), dismiss: () => undefined };
    return <View>{children}</View>;
  };
  return { ...jest.requireActual('../../../components/ui/SheetModal'), __esModule: true, default: SheetModal };
});

import { act, create, ReactTestRenderer } from 'react-test-renderer';
import { Text } from 'react-native';
import { Button, Chip, PressableScale } from '../../../components/ui';
import { formatLongDate, getTodayISO } from '../../../domain/dateMath';
import { setLanguage, t } from '../../../i18n';
import DottedWord from '../../../components/home/DottedWord';
import SheetHeading from '../../../components/home/SheetHeading';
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

// "storm" in the first question opens a sheet saying plainly what the storm is, like the season's
// name on Home (testers T11, T12; user, 2026-12-07). Nowhere else.
describe('Onboarding, what the storm is', () => {
  beforeEach(() => {
    mockSheet.presented = 0;
  });
  afterEach(() => setLanguage('en'));

  it.each(['en', 'fr'] as const)('opens from the dotted "storm" in the question (%s)', (language) => {
    setLanguage(language);
    let tree!: ReactTestRenderer;
    act(() => {
      tree = create(<OnboardingScreen />);
    });
    expect(tree.root.findAllByType(DottedWord)).toHaveLength(0); // not on the welcome
    act(() => tree.root.findAllByType(Button).find((b) => b.props.label === t('onboarding.begin'))!.props.onPress());

    const words = tree.root.findAllByType(DottedWord);
    expect(words.map((w) => w.props.word)).toEqual([t('onboarding.start.stormWord')]);
    const heading = tree.root.findByType(SheetHeading);
    expect(heading.props).toMatchObject({ title: t('onboarding.start.stormTitle'), hint: t('onboarding.start.storm') });
    // The sentence stays in the sheet, not on the page.
    const onPage = tree.root.findAllByType(Text).filter((node) => node.props.children === t('onboarding.start.storm'));
    expect(onPage.length).toBeGreaterThan(0);
    expect(onPage.every((node) => isInside(node, heading))).toBe(true);

    act(() => words[0].props.onPress());
    expect(mockSheet.presented).toBe(1);
    act(() => tree.unmount());
  });
});

const isInside = (node: { parent: unknown }, ancestor: unknown): boolean => {
  for (let at = node.parent as { parent: unknown } | null; at; at = at.parent as { parent: unknown } | null) {
    if (at === ancestor) return true;
  }
  return false;
};
