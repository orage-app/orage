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
let mockRouteParams: { date: string } | undefined;
let mockSharedToday = '2026-12-03';
jest.mock('../../hooks/useTodayISO', () => ({ useTodayISO: () => mockSharedToday }));
jest.mock('@react-navigation/native', () => ({
  ...jest.requireActual('@react-navigation/native'),
  useRoute: () => ({ params: mockRouteParams }),
}));

import { Text, TextInput } from 'react-native';
import { act, create, ReactTestRenderer } from 'react-test-renderer';
import { t } from '../../i18n';
import { useCycleStore } from '../../store/cycleStore';
import { useLogStore } from '../../store/logStore';
import JournalScreen from '../JournalScreen';

import { getTodayISO } from '../../domain/dateMath';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const TODAY = '2026-12-03';
const YESTERDAY = '2026-12-02';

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
const page = () => useLogStore.getState().logsByDate[TODAY];

// Tester T14: today's saved page can be changed until the day ends; past pages stay locked.
describe('JournalScreen, changing today’s page', () => {
  let tree: ReactTestRenderer;
  const open = (logsByDate: Record<string, object>, date?: string) => {
    mockRouteParams = date ? { date } : undefined;
    act(() => {
      useLogStore.setState({ logsByDate: logsByDate as never });
    });
    act(() => {
      tree = create(<JournalScreen />);
    });
    act(() => jest.advanceTimersByTime(1000));
  };
  // Today's page, written through the screen itself (its sky one the sky step offered).
  const writeToday = () => {
    open({});
    pressText(tree, t('journal.start'));
    pressLabelled(tree, t('journal.todaysSky', { sky: '' }));
    pressText(tree, t('journal.next'));
    pressText(tree, t('journal.next'));
    act(() => tree.root.findByType(TextInput).props.onChangeText('A slow day.'));
    pressText(tree, t('journal.next'));
    pressText(tree, t('journal.savePage'));
  };

  beforeEach(() => {
    jest.useFakeTimers({ now: new Date(2026, 11, 3, 10, 0) });
    mockSharedToday = TODAY;
    act(() => {
      useCycleStore.setState({
        settings: { averageCycleLength: 28, averagePeriodLength: 5 },
        currentCycle: { periodStartDate: '2026-11-25', periodEndDate: '2026-11-29' },
        history: [],
      });
    });
  });
  afterEach(() => {
    act(() => tree.unmount());
    jest.useRealTimers();
  });

  it('opens today’s saved page filled in, and Save replaces it', () => {
    expect(getTodayISO()).toBe(TODAY);
    writeToday();
    const saved = page();
    expect(saved.notes).toBe('A slow day.');
    expect(texts(tree)).toContain(t('journal.changePage'));

    pressText(tree, t('journal.changePage'));
    // The sky step, with the saved sky still picked: Next is there straight away.
    expect(texts(tree)).toContain(t('journal.next'));
    pressText(tree, t('journal.next'));
    pressText(tree, t('journal.next'));
    expect(tree.root.findByType(TextInput).props.value).toBe('A slow day.');
    act(() => tree.root.findByType(TextInput).props.onChangeText('Better now.'));
    expect(page()).toEqual(saved); // nothing changes before Save
    pressText(tree, t('journal.next'));
    pressText(tree, t('journal.savePage'));

    expect(page()).toEqual({ ...saved, notes: 'Better now.' });
    expect(texts(tree)).toContain('Better now.');
    expect(texts(tree)).toContain(t('journal.changePage'));
  });

  it('Back with changes asks, and leaving keeps the page as saved', () => {
    writeToday();
    const saved = page();
    pressText(tree, t('journal.changePage'));
    pressLabelled(tree, t('journal.todaysSky', { sky: '' })); // unpicks the saved sky
    pressText(tree, t('common.back'));
    expect(texts(tree)).toContain(t('journal.confirm.back.messageEdit'));
    pressText(tree, t('journal.confirm.back.confirm'));
    expect(page()).toEqual(saved);
    expect(texts(tree)).toContain(t('journal.changePage'));
    expect(texts(tree)).toContain('A slow day.');
  });

  it('Back with nothing changed goes straight back to the page', () => {
    writeToday();
    pressText(tree, t('journal.changePage'));
    pressText(tree, t('common.back'));
    expect(texts(tree)).not.toContain(t('journal.confirm.back.messageEdit'));
    expect(texts(tree)).toContain(t('journal.changePage'));
  });

  it('a rested page today can be written after all', () => {
    open({ [TODAY]: { date: TODAY, skipped: true } });
    expect(texts(tree)).toContain(t('journal.rested'));
    pressText(tree, t('journal.writeAfterAll'));
    expect(texts(tree)).not.toContain(t('journal.next')); // starts empty: no sky yet
    pressLabelled(tree, t('journal.todaysSky', { sky: '' }));
    pressText(tree, t('journal.next'));
    pressText(tree, t('journal.next'));
    pressText(tree, t('journal.next'));
    pressText(tree, t('journal.savePage'));
    expect(page().skipped).toBeUndefined();
    expect(page().sky).toBeDefined();
  });

  it('a past page stays locked: no way to change it', () => {
    open({ [YESTERDAY]: { date: YESTERDAY, mood: ['calm'] }, [TODAY]: { date: TODAY, mood: ['sofa'] } }, YESTERDAY);
    expect(texts(tree)).not.toContain(t('journal.changePage'));
    expect(texts(tree)).not.toContain(t('journal.writeAfterAll'));
  });
});
