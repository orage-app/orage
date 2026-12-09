jest.mock('react-native-mmkv', () => {
  const { createMockMMKV } = jest.requireActual('react-native-mmkv/lib/createMMKV/createMockMMKV');
  return { createMMKV: () => createMockMMKV() };
});
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));
jest.mock('../../components/Icon', () => () => null);
// The sheet and its scroll view as plain views: this test is about the page shown, not the sheet.
jest.mock('../../components/ui/SheetScreen', () => {
  const { forwardRef } = jest.requireActual('react');
  const { View } = jest.requireActual('react-native');
  return {
    __esModule: true,
    default: forwardRef(({ children }: { children: unknown }, _ref: unknown) => <View>{children}</View>),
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
// The shared today, held back as it is for a moment after a night in the background.
let mockSharedToday = '2026-11-11';
jest.mock('../../hooks/useTodayISO', () => ({ useTodayISO: () => mockSharedToday }));
let mockParams: { date?: string } | undefined;
jest.mock('@react-navigation/native', () => ({
  ...jest.requireActual('@react-navigation/native'),
  useRoute: () => ({ params: mockParams }),
}));

import { Text } from 'react-native';
import { act, create, ReactTestRenderer } from 'react-test-renderer';
import ConfirmCard from '../../components/journal/ConfirmCard';
import { formatLongDate } from '../../domain/dateMath';
import { t } from '../../i18n';
import { useCycleStore } from '../../store/cycleStore';
import { useLogStore } from '../../store/logStore';
import JournalScreen from '../JournalScreen';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const YESTERDAY = '2026-11-11';
const TODAY = '2026-11-12';

const shownDate = (tree: ReactTestRenderer) =>
  tree.root
    .findAllByType(Text)
    .map((node) => node.props.children)
    .find((text) => text === formatLongDate(YESTERDAY) || text === formatLongDate(TODAY));
const card = (tree: ReactTestRenderer) => tree.root.findByType(ConfirmCard).props;
const pressText = (tree: ReactTestRenderer, label: string) => {
  const button = tree.root.find(
    (node) => typeof node.props.onPress === 'function' && node.findAllByType(Text).some((text) => text.props.children === label)
  );
  act(() => button.props.onPress());
  act(() => jest.advanceTimersByTime(1000)); // the step's fade-in
};

// Opened on Nov 11, the phone left overnight, the Nov 12 journal reminder tapped (TEST_FINDINGS E41).
describe('JournalScreen, a journal reminder after the day turned', () => {
  let tree: ReactTestRenderer;
  beforeEach(() => {
    jest.useFakeTimers({ now: new Date(2026, 10, 11, 21, 0) });
    mockSharedToday = YESTERDAY;
    mockParams = undefined;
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
    expect(shownDate(tree)).toBe(formatLongDate(YESTERDAY));
  });
  afterEach(() => {
    act(() => tree.unmount());
    jest.useRealTimers();
  });

  const tapReminder = () => {
    jest.setSystemTime(new Date(2026, 10, 12, 21, 5)); // the clock is on the new day, the shared today not yet
    mockParams = { date: TODAY };
    act(() => tree.update(<JournalScreen />));
  };

  it('turns to the new day’s page when nothing is unsaved', () => {
    tapReminder();
    expect(shownDate(tree)).toBe(formatLongDate(TODAY));
    expect(card(tree).visible).toBe(false);
  });

  it('asks before dropping yesterday’s draft: Keep writing stays, Leave turns the page', () => {
    pressText(tree, t('journal.start'));
    const skyPrefix = t('journal.todaysSky', { sky: '' });
    const sky = tree.root.find(
      (node) => typeof node.props.onPress === 'function' && String(node.props.accessibilityLabel ?? '').startsWith(skyPrefix)
    );
    act(() => sky.props.onPress()); // a sky picked: an unsaved draft for yesterday
    tapReminder();
    expect(card(tree).visible).toBe(true);
    expect(card(tree).message).toBe(t('journal.confirm.turn.message'));
    expect(shownDate(tree)).toBe(formatLongDate(YESTERDAY));

    act(() => card(tree).onCancel());
    expect(card(tree).visible).toBe(false);
    expect(shownDate(tree)).toBe(formatLongDate(YESTERDAY));

    mockParams = { date: TODAY }; // tapped again
    act(() => tree.update(<JournalScreen />));
    act(() => card(tree).onConfirm());
    expect(shownDate(tree)).toBe(formatLongDate(TODAY));
  });
});
