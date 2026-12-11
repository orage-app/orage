// The keyboard's shown / hidden events, kept so a test can send them.
const mockKeyboardListeners: Record<string, (e: { endCoordinates: { height: number } }) => void> = {};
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

import { Dimensions, Keyboard, Platform, Text, TextInput, View } from 'react-native';
import { act, create, ReactTestRenderer } from 'react-test-renderer';
import { t } from '../../i18n';
import { useCycleStore } from '../../store/cycleStore';
import { useLogStore } from '../../store/logStore';
import { formatLongDate } from '../../domain/dateMath';
import { FONT_METRICS, getBaselineNudge, getRuleLine, sizes, typography } from '../../theme';
import JournalScreen, { fromNoteBoxText, getNoteBoxHeight, getHandTails, getNoteBoxLines, toNoteBoxText } from '../JournalScreen';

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
// The box around the text box, which fills it.
const noteFrame = (tree: ReactTestRenderer) =>
  noteBox(tree).parent!.parent!.findByType(View);
const boxHeight = (tree: ReactTestRenderer) =>
  Object.assign({}, ...[noteFrame(tree).props.style].flat(4).filter(Boolean)).height as number;

// Tester feedback T3: on Android a touch on a text box stays the box's, so a long note could be
// scrolled neither by the page nor (grown to its text) by the box. The note is one box
// (down to the footer, above the keyboard while it's open) that scrolls its own text.
describe('JournalScreen, a long note on Android', () => {
  let tree: ReactTestRenderer;
  const os = Platform.OS;
  beforeEach(() => {
    jest.useFakeTimers({ now: new Date(2026, 10, 12, 21, 0) });
    Platform.OS = 'android';
    jest.spyOn(Keyboard, 'addListener').mockImplementation(((event: string, handler: (e: { endCoordinates: { height: number } }) => void) => {
      mockKeyboardListeners[event] = handler;
      return { remove: () => undefined };
    }) as unknown as typeof Keyboard.addListener);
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

  it('keeps the page still on this step, so only the note scrolls', () => {
    const page = () => tree.root.findAll((node) => node.props.keyboardShouldPersistTaps === 'handled')[0];
    expect(page().props.scrollEnabled).toBe(false);
    pressText(tree, t('common.back')); // note → mood
    expect(page().props.scrollEnabled).toBe(true);
  });

  // v1.0.0 A1: the note's text on the paper's rules.
  const flat = (style: unknown) => Object.assign({}, ...[style].flat(4).filter(Boolean));
  const SCALE = Dimensions.get('window').fontScale; // React Native's test phone says 2

  it('writes one line per rule, each baseline moved onto its rule', () => {
    const style = flat(noteBox(tree).props.style);
    expect(style.lineHeight).toBe(40);
    expect(style.paddingTop).toBeCloseTo(
      getBaselineNudge(typography.hand.fontFamily!, typography.hand.fontSize! * SCALE, 40 * SCALE, Platform.OS)
    );
  });

  // The user's phone at 90 % font size: a bare line height of 40 came out 36 apart on screen, so
  // the note's lines drifted off the page's rules (2026-12-11). React Native multiplies the line
  // height by the font scale, so what it's given times the scale must be whole rules.
  it.each([0.85, 0.9, 1, 1.15, 1.3, 1.5, 2])('keeps one line per rule on screen at a font scale of %s', (scale) => {
    act(() => tree.unmount());
    const window = Dimensions.get('window');
    const get = jest.spyOn(Dimensions, 'get').mockReturnValue({ ...window, fontScale: scale });
    act(() => {
      tree = create(<JournalScreen />);
    });
    pressText(tree, t('journal.start'));
    pressLabelled(tree, t('journal.todaysSky', { sky: '' }));
    pressText(tree, t('journal.next'));
    pressText(tree, t('journal.next'));
    const style = flat(noteBox(tree).props.style);
    const onScreen = style.lineHeight * scale;
    expect(onScreen % 40).toBeCloseTo(0);
    expect(onScreen).toBe(scale * 22 * 1.25 <= 40 ? 40 : 80); // two rules once the writing is too tall
    expect(style.paddingTop).toBeCloseTo(
      getBaselineNudge(typography.hand.fontFamily!, typography.hand.fontSize! * scale, onScreen, Platform.OS)
    );
    const placeholder = tree.root.findAllByType(Text).find((node) => node.props.children === t('journal.notePlaceholder'))!;
    expect(flat(placeholder.props.style)).toMatchObject({ lineHeight: style.lineHeight, top: style.paddingTop });
    get.mockRestore();
  });

  it('draws its own placeholder on the first rule, which lets a tap through and goes once something is written', () => {
    expect(noteBox(tree).props.placeholder).toBeUndefined(); // Android drew it off the rule
    expect(noteBox(tree).props.accessibilityHint).toBe(t('journal.notePlaceholder'));
    const placeholder = () => tree.root.findAllByType(Text).filter((node) => node.props.children === t('journal.notePlaceholder'));
    const style = flat(placeholder()[0].props.style);
    expect(style).toMatchObject({ lineHeight: 40, position: 'absolute', top: flat(noteBox(tree).props.style).paddingTop });
    expect(style.pointerEvents).toBe('none'); // on web it caught the click, so the box never focused
    act(() => noteBox(tree).props.onChangeText('Calm day'));
    expect(placeholder()).toHaveLength(0);
  });

  it('is whole lines tall, plus the last line’s tails, and see-through, on the page’s own lines', () => {
    const gap = 40 * SCALE;
    const tails = boxHeight(tree) % gap;
    // The tails of g, p, y under the last rule show (the box ended on it and sliced them, user,
    // 2026-12-08); the next line's tallest letters, a whole ascent above its rule, don't.
    const { descender, ascender, unitsPerEm } = FONT_METRICS[typography.hand.fontFamily!];
    const size = typography.hand.fontSize! * SCALE;
    expect(tails).toBeGreaterThanOrEqual((descender / unitsPerEm) * size);
    expect(tails).toBeLessThan(gap - (ascender / unitsPerEm) * size);
    expect(flat(noteFrame(tree).props.style).backgroundColor).toBeUndefined();
    // No rules of its own: they re-rendered the step on every scroll and cut Android's fling short.
    expect(noteBox(tree).props.onScroll).toBeUndefined();
    expect(flat(noteBox(tree).props.style).outlineWidth).toBe(0); // no browser focus ring on web
  });

  it('sets the top bar’s Close and the date on the paper’s first two rules', () => {
    const date = tree.root.findAllByType(Text).find((node) => node.props.children === formatLongDate('2026-11-12'))!;
    const dateLine = getRuleLine(typography.cardTitle.fontFamily!, typography.cardTitle.fontSize!, SCALE, sizes.paperLineGap, Platform.OS);
    expect(flat(date.props.style)).toMatchObject({ lineHeight: dateLine.lineHeight, top: dateLine.top });
    expect(flat(date.props.style).marginTop).toBeUndefined(); // right under the row, on the next rule
    const close = tree.root.findAllByType(Text).find((node) => node.props.children === t('common.close'))!;
    const linkLine = getRuleLine(typography.handButton.fontFamily!, typography.handButton.fontSize!, SCALE, sizes.paperLineGap, Platform.OS);
    expect(flat(close.props.style).lineHeight).toBe(linkLine.lineHeight);
    expect(flat(close.parent!.props.style).top).toBe(linkLine.top); // the link moves, its arrow with it
  });

  it('sets the step’s title and the first line of its hint on the next two rules, the page below where it was', () => {
    const title = tree.root.findAllByType(Text).find((node) => node.props.children === t('journal.notePrompt'))!;
    const titleLine = getRuleLine(typography.prompt.fontFamily!, typography.prompt.fontSize!, SCALE, sizes.paperLineGap, Platform.OS);
    const titleStyle = flat(title.props.style);
    // Up by the room under the date: its line box starts on the date's rule and ends on the next.
    expect(titleStyle).toMatchObject({ lineHeight: titleLine.lineHeight, top: titleLine.top, marginTop: -24 });
    const hint = tree.root.findAllByType(Text).find((node) => node.props.children === t('journal.noteHint'))!;
    const hintStyle = flat(hint.props.style);
    const hintLine = 20 * SCALE;
    // Its first line box ends one rule under the title's, the baseline moved onto that rule.
    expect(hintStyle.marginTop).toBe(40 - hintLine);
    expect(hintStyle.top).toBeCloseTo(getBaselineNudge(typography.body.fontFamily!, 15 * SCALE, hintLine, Platform.OS));
    expect(hintStyle.lineHeight).toBe(20); // its own spacing: a second line falls between two rules
  });

  it('fills the room down to the footer, and above the keyboard while it is open', () => {
    // React Native's test views answer measureInWindow with nothing: the box's top is 250.
    const input = noteBox(tree).instance as { measureInWindow: (done: (x: number, y: number) => void) => void };
    input.measureInWindow = (done) => done(0, 250);
    act(() => noteBox(tree).props.onLayout({ nativeEvent: { layout: { x: 0, y: 0, width: 300, height: 100 } } }));
    const closed = boxHeight(tree);
    act(() => mockKeyboardListeners.keyboardDidShow({ endCoordinates: { height: 400 } }));
    const open = boxHeight(tree);
    act(() => mockKeyboardListeners.keyboardDidHide({ endCoordinates: { height: 0 } }));
    expect(boxHeight(tree)).toBe(closed);
    expect(open).toBeGreaterThan(4 * 40 * SCALE + 40); // measured, not the four-line floor
    expect(closed - open).toBeGreaterThan(400 - 40 * SCALE);
    expect(closed - open).toBeLessThanOrEqual(400 + 40 * SCALE);
    expect((closed - open) % (40 * SCALE)).toBe(0); // whole lines either way
  });

  // The user's screenshots (2026-12-09): empty, the box drew a short cursor above the rule.
  it('holds one zero-width space while empty, so its cursor is a whole line tall, and the note never gets it', () => {
    expect(noteBox(tree).props.value).toBe('\u200B');
    act(() => noteBox(tree).props.onChangeText('\u200BCalm day'));
    expect(noteBox(tree).props.value).toBe('Calm day');
    act(() => noteBox(tree).props.onChangeText(''));
    expect(noteBox(tree).props.value).toBe('\u200B'); // deleted past it: it comes back
    // Nothing written: no note on the page.
    pressText(tree, t('journal.next'));
    expect(tree.root.findAllByType(Text).some((node) => node.props.children === t('journal.notePrompt'))).toBe(false);
  });

  it('keeps one height however long the note gets', () => {
    const before = boxHeight(tree);
    act(() => noteBox(tree).props.onChangeText(LONG_NOTE));
    noteBox(tree).props.onContentSizeChange?.({ nativeEvent: { contentSize: { width: 300, height: 1020 } } });
    expect(boxHeight(tree)).toBe(before);
  });

});

// The opening page's title and line sit on the rules too (user, 2026-12-08), still in the middle.
describe('JournalScreen, the opening page', () => {
  const flat = (style: unknown) => Object.assign({}, ...[style].flat(4).filter(Boolean));
  const SCALE = Dimensions.get('window').fontScale;
  let tree: ReactTestRenderer;
  let blockTop = 130; // where the block lies on the page, its shift included
  beforeEach(() => {
    jest.useFakeTimers({ now: new Date(2026, 10, 12, 21, 0) });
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
    // React Native's test View answers measureLayout with nothing: say where the block lies.
    const view = tree.root.find(
      (node) =>
        typeof node.type !== 'string' &&
        typeof node.props.onLayout === 'function' &&
        node.findAllByType(Text).some((text) => text.props.children === t('journal.moodPrompt'))
    );
    view.instance.measureLayout = (_page: unknown, done: (x: number, y: number) => void) => done(0, blockTop);
  });
  afterEach(() => {
    act(() => tree.unmount());
    jest.useRealTimers();
  });

  const heading = () => {
    const title = tree.root.findAllByType(Text).find((node) => node.props.children === t('journal.moodPrompt'))!;
    return { title, block: title.parent! };
  };

  it('sets the title on a rule and the first line under it on the next one', () => {
    const { title } = heading();
    const titleLine = getRuleLine(typography.prompt.fontFamily!, typography.prompt.fontSize!, SCALE, sizes.paperLineGap, Platform.OS);
    expect(flat(title.props.style)).toMatchObject({ lineHeight: titleLine.lineHeight, top: titleLine.top, textAlign: 'center' });
    const line = tree.root.findAllByType(Text).find((node) => node.props.children === t('journal.intro'))!;
    const hintLine = 20 * SCALE;
    expect(flat(line.props.style).marginTop).toBe(40 - hintLine);
    expect(flat(line.props.style).top).toBeCloseTo(getBaselineNudge(typography.body.fontFamily!, 15 * SCALE, hintLine, Platform.OS));
  });

  it('moves the block to the nearest rule, at most half a rule, and stays there once moved', () => {
    const { block } = heading();
    act(() => block.props.onLayout());
    expect(flat(heading().block.props.style).top).toBe(-10); // 130 is 10 under the rule at 120
    blockTop = 120; // laid out again, the shift now included
    act(() => heading().block.props.onLayout());
    expect(flat(heading().block.props.style).top).toBe(-10);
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

describe('getNoteBoxLines', () => {
  it('fits whole lines and the last one’s tails in the room, never fewer than four lines', () => {
    const tails = getNoteBoxLines(0, 40, getHandTails(22)) - 4 * 40;
    expect(tails).toBeGreaterThan(0);
    expect(tails).toBeLessThan(40);
    expect(getNoteBoxLines(12 * 40 + tails, 40, tails)).toBe(12 * 40 + tails);
    expect(getNoteBoxLines(12 * 40 + tails - 1, 40, tails)).toBe(11 * 40 + tails);
  });
});

describe('toNoteBoxText / fromNoteBoxText', () => {
  it('gives an empty note one zero-width space on Android only, and takes every one out of what is typed', () => {
    expect(toNoteBoxText('', 'android')).toBe('\u200B');
    expect(toNoteBoxText('', 'ios')).toBe('');
    expect(toNoteBoxText('', 'web')).toBe('');
    expect(toNoteBoxText('Calm', 'android')).toBe('Calm');
    expect(fromNoteBoxText('\u200B')).toBe('');
    expect(fromNoteBoxText('Ca\u200Blm\u200B')).toBe('Calm'); // a paste carrying one too
  });
});
