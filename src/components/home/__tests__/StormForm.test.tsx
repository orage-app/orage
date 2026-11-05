jest.mock('react-native-mmkv', () => {
  const { createMockMMKV } = jest.requireActual('react-native-mmkv/lib/createMMKV/createMockMMKV');
  return { createMMKV: () => createMockMMKV() };
});
jest.mock('../../Icon', () => () => null);

import { act, create, ReactTestRenderer } from 'react-test-renderer';
import { t } from '../../../i18n';
import { useCycleStore } from '../../../store/cycleStore';
import { PressableScale } from '../../ui';
import StormForm from '../StormForm';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const todayISO = '2026-10-05';

function form(index: number | null) {
  let tree!: ReactTestRenderer;
  act(() => {
    tree = create(<StormForm index={index} todayISO={todayISO} onClose={() => {}} />);
  });
  return tree;
}
const buttons = (tree: ReactTestRenderer) => tree.root.findAllByType(PressableScale);
const clearButtons = (tree: ReactTestRenderer) =>
  buttons(tree).filter((node) => node.props.accessibilityLabel === t('stormForm.clearEnd'));
const endField = (tree: ReactTestRenderer) =>
  buttons(tree).find((node) => String(node.props.accessibilityLabel).startsWith(`${t('stormForm.ended')}, `))!;

// "Not ended yet" is an "×" in the Ended field, not a chip row under it (TEST_FINDINGS P25).
describe('StormForm, clearing the end', () => {
  beforeEach(() => {
    act(() => {
      useCycleStore.setState({
        settings: { averageCycleLength: 28, averagePeriodLength: 5 },
        currentCycle: { periodStartDate: '2026-10-01', periodEndDate: '2026-10-04' },
        history: [{ periodStartDate: '2026-09-03', periodEndDate: '2026-09-07' }],
      });
    });
  });

  it('clears the latest storm’s end to "Not ended yet", then hides the ×', () => {
    const tree = form(1);
    expect(clearButtons(tree)).toHaveLength(1);
    act(() => clearButtons(tree)[0].props.onPress());
    expect(endField(tree).props.accessibilityLabel).toBe(`${t('stormForm.ended')}, ${t('stormForm.notEnded')}`);
    expect(clearButtons(tree)).toHaveLength(0);
  });

  it('offers no × on a past storm with an end', () => {
    expect(clearButtons(form(0))).toHaveLength(0);
  });
});
