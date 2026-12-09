jest.mock('react-native-mmkv', () => {
  const { createMockMMKV } = jest.requireActual('react-native-mmkv/lib/createMMKV/createMockMMKV');
  return { createMMKV: () => createMockMMKV() };
});
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));
jest.mock('../../components/Icon', () => () => null);
// The sheet and its scroll view as plain views, the footer (Next, Save) drawn under the page.
jest.mock('../../components/ui/SheetScreen', () => {
  const { forwardRef } = jest.requireActual('react');
  const { View } = jest.requireActual('react-native');
  return {
    __esModule: true,
    default: forwardRef(
      ({ children, footerComponent }: { children: unknown; footerComponent?: (props: object) => unknown }, _ref: unknown) => (
        <View>
          {children}
          {footerComponent?.({})}
        </View>
      )
    ),
    SheetFooter: ({ children }: { children: unknown }) => <View>{children}</View>,
    SheetPageEnd: () => null,
    useSheetKeyboardHeight: () => null,
  };
});
jest.mock('@gorhom/bottom-sheet', () => {
  const { forwardRef } = jest.requireActual('react');
  const { ScrollView, TextInput } = jest.requireActual('react-native');
  return {
    BottomSheetScrollView: forwardRef((props: object, ref: unknown) => <ScrollView ref={ref} {...props} />),
    BottomSheetTextInput: TextInput,
  };
});
let mockSharedToday = '2026-11-11';
jest.mock('../../hooks/useTodayISO', () => ({ useTodayISO: () => mockSharedToday }));
jest.mock('@react-navigation/native', () => ({
  ...jest.requireActual('@react-navigation/native'),
  useRoute: () => ({ params: undefined }),
}));

import { Text } from 'react-native';
import { act, create, ReactTestRenderer } from 'react-test-renderer';
import { t } from '../../i18n';
import { useCycleStore } from '../../store/cycleStore';
import { useLogStore } from '../../store/logStore';
import JournalScreen from '../JournalScreen';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const YESTERDAY = '2026-11-11';
const TODAY = '2026-11-12';

const texts = (tree: ReactTestRenderer) => tree.root.findAllByType(Text).map((node) => node.props.children);
const pressText = (tree: ReactTestRenderer, label: string) => {
  const button = tree.root.find(
    (node) => typeof node.props.onPress === 'function' && node.findAllByType(Text).some((text) => text.props.children === label)
  );
  act(() => button.props.onPress());
  act(() => jest.advanceTimersByTime(1000)); // the step's fade-in
};
const pressLabelled = (tree: ReactTestRenderer, prefix: string) => {
  const button = tree.root.find(
    (node) => typeof node.props.onPress === 'function' && String(node.props.accessibilityLabel ?? '').startsWith(prefix)
  );
  act(() => button.props.onPress());
  act(() => jest.advanceTimersByTime(1000));
};

// A page written just before midnight, saved after it, then the arrow to the new day's empty page
// (TEST_FINDINGS E42): the new page opens at its start, never on the saved page's review.
describe('JournalScreen, a saved page then the day arrow', () => {
  let tree: ReactTestRenderer;
  beforeEach(() => {
    jest.useFakeTimers({ now: new Date(2026, 10, 11, 23, 50) });
    mockSharedToday = YESTERDAY;
    act(() => {
      useLogStore.setState({ logsByDate: {} });
      useCycleStore.setState({
        settings: { averageCycleLength: 28, averagePeriodLength: 5 },
        currentCycle: { periodStartDate: '2026-11-01', periodEndDate: '2026-11-05' },
        history: [],
      });
    });
    act(() => {
      tree = create(<JournalScreen />);
    });
  });
  afterEach(() => {
    act(() => tree.unmount());
    jest.useRealTimers();
  });

  it('opens the new day’s page at its start, with no draft carried over', () => {
    pressText(tree, t('journal.start'));
    pressLabelled(tree, t('journal.todaysSky', { sky: '' }));
    pressText(tree, t('journal.next')); // sky → mood
    pressText(tree, t('journal.next')); // mood → note
    pressText(tree, t('journal.next')); // note → review
    jest.setSystemTime(new Date(2026, 10, 12, 0, 5));
    mockSharedToday = TODAY; // midnight passed while writing
    act(() => tree.update(<JournalScreen />));
    pressText(tree, t('journal.savePage'));
    expect(Object.keys(useLogStore.getState().logsByDate)).toEqual([YESTERDAY]);

    pressLabelled(tree, t('journal.nextPage', { date: '' }).trim());
    expect(texts(tree)).toContain(t('journal.start'));
    expect(texts(tree)).not.toContain(t('journal.savePage'));
    expect(Object.keys(useLogStore.getState().logsByDate)).toEqual([YESTERDAY]);
  });
});
