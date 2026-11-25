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
      ({ children, footerComponent }: { children: unknown; footerComponent?: (props: object) => unknown }, _ref: unknown) => (
        <View>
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
import JournalScreen from '../JournalScreen';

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
const noteText = (tree: ReactTestRenderer) =>
  tree.root.find((node) => node.props.accessibilityHint === t('journal.noteEditHint') && typeof node.props.onPress === 'function');
// A touch on the note that lifts at fromY + moved: a tap stays put, a drag that scrolled moves.
const touchNote = (tree: ReactTestRenderer, moved: number) => {
  const note = noteText(tree);
  act(() => {
    note.props.onPressIn({ nativeEvent: { pageY: 500 } });
    note.props.onPress({ nativeEvent: { pageY: 500 + moved } });
  });
};

// Tester feedback T3: a long note couldn't be scrolled once the keyboard was closed, because on
// Android the text box keeps every touch that lands on it. Out of typing, the note is plain text
// (it scrolls with the page); a tap brings the box back.
describe('JournalScreen, a long note on Android', () => {
  let tree: ReactTestRenderer;
  const os = Platform.OS;
  let keyboardHidden: (() => void) | undefined;
  beforeEach(() => {
    jest.useFakeTimers({ now: new Date(2026, 10, 12, 21, 0) });
    Platform.OS = 'android';
    jest.spyOn(Keyboard, 'addListener').mockImplementation(((event: string, listener: () => void) => {
      if (event === 'keyboardDidHide') keyboardHidden = listener;
      return { remove: () => undefined };
    }) as typeof Keyboard.addListener);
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
  });
  afterEach(() => {
    act(() => tree.unmount());
    Platform.OS = os;
    jest.restoreAllMocks();
    jest.useRealTimers();
  });

  it('shows the note as text until a tap, then types in a box that opens the keyboard', () => {
    expect(tree.root.findAllByType(TextInput)).toHaveLength(0);
    touchNote(tree, 0);
    const input = tree.root.findByType(TextInput);
    expect(input.props.autoFocus).toBe(true);
    act(() => input.props.onChangeText(LONG_NOTE));
    expect(tree.root.findByType(TextInput).props.value).toBe(LONG_NOTE);
  });

  it('turns the note back into text when the keyboard closes, keeping what was written', () => {
    touchNote(tree, 0);
    act(() => tree.root.findByType(TextInput).props.onChangeText(LONG_NOTE));
    act(() => keyboardHidden?.());
    expect(tree.root.findAllByType(TextInput)).toHaveLength(0);
    expect(noteText(tree).findByType(Text).props.children).toBe(LONG_NOTE);
  });

  it('keeps the keyboard closed for a drag that scrolled the page', () => {
    touchNote(tree, 120);
    expect(tree.root.findAllByType(TextInput)).toHaveLength(0);
  });

  it('grows the box with its text instead of scrolling inside it', () => {
    touchNote(tree, 0);
    const input = tree.root.findByType(TextInput);
    act(() => input.props.onContentSizeChange({ nativeEvent: { contentSize: { width: 300, height: 1020 } } }));
    const style = Object.assign({}, ...[tree.root.findByType(TextInput).props.style].flat(2).filter(Boolean));
    expect(style.height).toBeGreaterThan(1020);
  });
});
