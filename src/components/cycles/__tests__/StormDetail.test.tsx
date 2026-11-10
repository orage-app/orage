jest.mock('react-native-mmkv', () => {
  const { createMockMMKV } = jest.requireActual('react-native-mmkv/lib/createMMKV/createMockMMKV');
  return { createMMKV: () => createMockMMKV() };
});
jest.mock('../../ui/haptics', () => ({ haptics: { success: jest.fn() } }));
// PressableScale's reanimated wrapper hides its props from the tree; a plain Pressable presses fine.
jest.mock('../../ui/PressableScale', () => {
  const { Pressable } = jest.requireActual('react-native');
  return { __esModule: true, default: Pressable };
});

import { act, create, ReactTestRenderer } from 'react-test-renderer';
import { getTodayISO } from '../../../domain/dateMath';
import { useCycleStore } from '../../../store/cycleStore';
import StormDetail from '../StormDetail';
import { t } from '../../../i18n';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const settings = { averageCycleLength: 28, averagePeriodLength: 5 };
const history = [{ periodStartDate: '2026-08-21', periodEndDate: '2026-08-25' }];
const currentCycle = { periodStartDate: '2026-09-20', periodEndDate: '2026-09-24' };

function press(renderer: ReactTestRenderer, label: string) {
  const node = renderer.root
    .findAll((n) => typeof n.props.onPress === 'function')
    .find((n) => n.props.accessibilityLabel === label || n.findAll((c) => typeof c.props.children === 'string' && c.props.children.includes(label)).length > 0);
  act(() => node!.props.onPress());
}

function texts(renderer: ReactTestRenderer): string[] {
  return renderer.root
    .findAll((n) => typeof n.props.children === 'string')
    .map((n) => n.props.children as string);
}

// Pain test MIN-6: deleting a storm changes the log at once, but the sheet keeps drawing through
// its ~250 ms close. Read live, the storm was gone (the sheet blanked) or the merged one showed.
describe('StormDetail delete', () => {
  let renderer: ReactTestRenderer;

  beforeEach(() => {
    useCycleStore.setState({ settings, history: [...history], currentCycle });
    act(() => {
      renderer = create(<StormDetail index={1} todayISO={getTodayISO()} onDeleted={() => {}} onChangeDates={() => {}} />);
    });
  });

  afterEach(() => {
    act(() => renderer.unmount());
  });

  it('keeps showing its content through the close after deleting the current storm', () => {
    press(renderer, t('storm.delete.a11y'));
    press(renderer, t('common.delete'));

    // The store has moved on: the deleted storm is gone from the log.
    expect(useCycleStore.getState().currentCycle).toEqual(history[0]);
    // The sheet's content is still there while it closes.
    expect(texts(renderer)).toContain(t('storm.delete.title'));
    expect(renderer.root.findAll(() => true).length).toBeGreaterThan(0);
  });

});
