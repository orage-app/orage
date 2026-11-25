jest.mock('react-native-mmkv', () => {
  const { createMockMMKV } = jest.requireActual('react-native-mmkv/lib/createMMKV/createMockMMKV');
  return { createMMKV: () => createMockMMKV() };
});
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));
jest.mock('../../components/Icon', () => () => null);
jest.mock('../../components/ui/SheetScreen', () => {
  const { forwardRef } = jest.requireActual('react');
  const { View } = jest.requireActual('react-native');
  return {
    __esModule: true,
    default: forwardRef(
      (
        { children, footerComponent, contentDrags }: { children: unknown; footerComponent?: (props: object) => unknown; contentDrags?: boolean },
        _ref: unknown
      ) => (
        <View testID="sheet" accessibilityValue={{ text: String(contentDrags ?? true) }}>
          {children}
          {footerComponent?.({})}
        </View>
      )
    ),
    SheetFooter: ({ children }: { children: unknown }) => <View>{children}</View>,
    SheetPageEnd: () => null,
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
jest.mock('../../hooks/useTodayISO', () => ({ useTodayISO: () => '2026-11-12' }));
jest.mock('@react-navigation/native', () => ({
  ...jest.requireActual('@react-navigation/native'),
  useRoute: () => ({ params: undefined }),
}));

import { Keyboard, Platform, Text, TextInput } from 'react-native';
import { act, create, ReactTestRenderer } from 'react-test-renderer';
import { t } from '../../i18n';
import { useCycleStore } from '../../store/cycleStore';
import { useLogStore } from '../../store/logStore';
import JournalScreen, { getNoteBoxHeight } from '../JournalScreen';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const LONG_NOTE = Array.from({ length: 30 }, (_, i) => `Line ${i + 1}`).join('\n');

const settle = () => act(() => jest.advanceTimersByTime(1000)); // a step's fade-in
const pressText = (tree: ReactTestRenderer, label: string) => {
  const button = tree.root.find(
    (node) => typeof node.props.onPress === 'function' && node.findAllByType(Text).some((text) => text.props.children === label)
  );
  act(() => button.props.onPress());
  settle();
};
const pressLabelled = (tree: ReactTestRenderer, prefix: string) => {
  const button = tree.root.find(
    (node) => typeof node.props.onPress === 'function' && String(node.props.accessibilityLabel ?? '').startsWith(prefix)
  );
  act(() => button.props.onPress());
  settle();
};
const noteBox = (tree: ReactTestRenderer) => tree.root.findByType(TextInput);
const boxHeight = (tree: ReactTestRenderer) =>
  Object.assign({}, ...[noteBox(tree).props.style].flat(2).filter(Boolean)).height as number;

// Tester feedback T3: on Android a touch on a text box stays the box's, so a long note could be
// scrolled neither by the page nor (grown to its text) by the box. The note is one box
// (down to the footer, above the keyboard while it's open) that scrolls its own text.
describe('JournalScreen, a long note on Android', () => {
  let tree: ReactTestRenderer;
  const os = Platform.OS;
  beforeEach(() => {
    jest.useFakeTimers({ now: new Date(2026, 10, 12, 21, 0) });
    Platform.OS = 'android';
    jest.spyOn(Keyboard, 'addListener').mockImplementation((() => ({ remove: () => undefined })) as unknown as typeof Keyboard.addListener);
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
    pressText(tree, t('journal.start'));
    pressLabelled(tree, t('journal.todaysSky', { sky: '' }));
    pressText(tree, t('journal.next')); // sky → mood
    pressText(tree, t('journal.next')); // mood → note
    act(() => noteBox(tree).props.onLayout({ nativeEvent: { layout: { x: 0, y: 0, width: 300, height: 100 } } }));
  });
  afterEach(() => {
    act(() => tree.unmount());
    Platform.OS = os;
    jest.restoreAllMocks();
    jest.useRealTimers();
  });

  it('is a box that scrolls its own text from the start, without opening the keyboard', () => {
    const box = noteBox(tree);
    expect(box.props.multiline).toBe(true);
    expect(box.props.scrollEnabled).toBe(true);
    expect(box.props.autoFocus).toBeFalsy();
    act(() => box.props.onChangeText(LONG_NOTE));
    expect(noteBox(tree).props.value).toBe(LONG_NOTE);
  });

  it('leaves a swipe on the page to the note: only the handle drags the sheet on this step', () => {
    expect(tree.root.findByProps({ testID: 'sheet' }).props.accessibilityValue.text).toBe('false');
    pressText(tree, t('common.back')); // note → mood
    expect(tree.root.findByProps({ testID: 'sheet' }).props.accessibilityValue.text).toBe('true');
  });

  it('keeps one height however long the note gets', () => {
    const before = boxHeight(tree);
    act(() => noteBox(tree).props.onChangeText(LONG_NOTE));
    noteBox(tree).props.onContentSizeChange?.({ nativeEvent: { contentSize: { width: 300, height: 1020 } } });
    expect(boxHeight(tree)).toBe(before);
  });

});

describe('getNoteBoxHeight', () => {
  const room = { windowHeight: 900, keyboardHeight: 350, footerHeight: 70 };
  it('ends above the keyboard and the footer', () => {
    const height = getNoteBoxHeight({ ...room, top: 250 });
    expect(height).toBeLessThanOrEqual(900 - 250 - 350 - 70);
    expect(height).toBeGreaterThan(900 - 250 - 350 - 70 - 40);
  });
  it('fills the page down to the footer while the keyboard is closed, and shrinks above it once open', () => {
    const closed = getNoteBoxHeight({ ...room, keyboardHeight: 0, top: 250 });
    const open = getNoteBoxHeight({ ...room, top: 250 });
    expect(closed).toBeGreaterThan(900 - 250 - 70 - 40);
    expect(closed - open).toBe(350);
  });
  it('keeps at least four ruled lines, on a small screen or before it is measured', () => {
    const lines = getNoteBoxHeight({ ...room, top: null });
    expect(getNoteBoxHeight({ ...room, windowHeight: 600, top: 300 })).toBe(lines);
    expect(lines).toBeGreaterThan(0);
  });
});
