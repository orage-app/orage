jest.mock('react-native-mmkv', () => {
  const { createMockMMKV } = jest.requireActual('react-native-mmkv/lib/createMMKV/createMockMMKV');
  return { createMMKV: () => createMockMMKV() };
});
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }));
jest.mock('../../store/notifications', () => ({
  notificationsSupported: false,
  getNotificationPermission: () => Promise.resolve('denied'),
  requestNotificationPermission: () => Promise.resolve('denied'),
  openNotificationSettings: () => Promise.resolve(),
}));
jest.mock('@gorhom/bottom-sheet', () => {
  const React = jest.requireActual('react');
  const BottomSheetModal = React.forwardRef(function BottomSheetModal(_props: Record<string, unknown>, ref: React.Ref<unknown>) {
    React.useImperativeHandle(ref, () => ({ present: jest.fn(), dismiss: jest.fn() }), []);
    return null;
  });
  return { BottomSheetModal };
});
const mockNavigate = jest.fn();
jest.mock('@react-navigation/native', () => ({
  useNavigation: () => ({ setParams: jest.fn(), navigate: mockNavigate, preload: jest.fn() }),
  useRoute: () => ({ params: {} }),
}));
// PressableScale hides its props from the tree: a plain Pressable lets the journal button be pressed.
jest.mock('../../components/ui/PressableScale', () => {
  const { Pressable } = jest.requireActual('react-native');
  return { __esModule: true, default: Pressable };
});

import { act, ReactTestRenderer } from 'react-test-renderer';
import { createMounted, unmountAll } from '../../testing/mounted';
import { SKY_DAYS } from '../../content/skies';
import { addDays, getTodayISO } from '../../domain/dateMath';
import HomeScreen from '../../screens/HomeScreen';
import { useCycleStore } from '../../store/cycleStore';
import { resetPreviewDay } from '../../store/previewDay';
import { getPreviewDays } from '../DayPreviewBar';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const SETTINGS = { averageCycleLength: 28, averagePeriodLength: 5 };
const today = getTodayISO();
const start = addDays(today, -9); // today is cycle day 10, spring
const cycle = { periodStartDate: start, periodEndDate: addDays(start, 4) };

beforeEach(() => {
  mockNavigate.mockClear();
  useCycleStore.setState({ settings: SETTINGS, currentCycle: cycle, history: [] });
});
afterEach(() => {
  unmountAll();
  act(() => resetPreviewDay());
});

describe('getPreviewDays', () => {
  it('runs from the cycle’s first day to its fifth late one, with each season’s first day, as days from today', () => {
    expect(getPreviewDays(SETTINGS, cycle, [], today)).toEqual({
      firstOffset: -9, // day 1
      lastOffset: 30, // day 40, the fifth late day (late from day 36: past the forecast's range)
      starts: {
        winter: -9, // day 1
        spring: -4, // day 6
        summer: 4, // day 14
        autumn: 7, // day 17
        between: 26, // day 36
      },
    });
  });
});

describe('getPreviewDays with a storm under way', () => {
  it('ends the storm on its usual last day, so the seasons after it can be previewed', () => {
    const open = { periodStartDate: addDays(today, -1) }; // since yesterday, no end yet
    expect(getPreviewDays(SETTINGS, open, [], today).starts).toEqual({
      winter: -1,
      spring: 4, // day 6, after a 5-day storm
      summer: 12,
      autumn: 15,
      between: 34,
    });
  });

  it('ends a storm that already ran past its usual length today', () => {
    const open = { periodStartDate: addDays(today, -7) }; // day 8 of a usual 5
    expect(getPreviewDays(SETTINGS, open, [], today).starts.spring).toBe(1); // tomorrow
  });
});

describe('DayPreviewBar on Home (dev builds)', () => {
  const render = async () => {
    let renderer!: ReactTestRenderer;
    await act(async () => {
      renderer = createMounted(<HomeScreen />);
    });
    return renderer;
  };
  const texts = (renderer: ReactTestRenderer) =>
    renderer.root.findAll((node) => typeof node.props.children === 'string').map((node) => node.props.children as string);
  const press = async (renderer: ReactTestRenderer, label: string) => {
    const button = renderer.root.find((node) => node.props.accessibilityRole === 'button' && node.props.onPress && texts({ root: node } as ReactTestRenderer).includes(label));
    await act(async () => button.props.onPress());
  };
  const subtitle = (renderer: ReactTestRenderer) =>
    texts(renderer)
      .map((text) => text.match(/Day \d+ of 28/)?.[0])
      .find(Boolean);

  it('shows another day on Home, and Today brings it back', async () => {
    const renderer = await render();
    expect(subtitle(renderer)).toBe('Day 10 of 28');

    await press(renderer, 'Summer');
    expect(subtitle(renderer)).toBe('Day 14 of 28');
    await press(renderer, '▶');
    expect(subtitle(renderer)).toBe('Day 15 of 28');

    await press(renderer, 'Today');
    expect(subtitle(renderer)).toBe('Day 10 of 28');
  });

  it('keeps the journal on the real today while it previews another day', async () => {
    const renderer = await render();
    await press(renderer, 'Autumn');
    expect(subtitle(renderer)).toBe('Day 17 of 28');

    const journal = renderer.root.find((node) => node.props.onPress && /journal/i.test(String(node.props.accessibilityLabel)));
    await act(async () => journal.props.onPress());
    expect(mockNavigate).toHaveBeenCalledWith('Journal', { date: today });
  });

  it('previews spring after a storm still under way, and Home’s storm stays unended', async () => {
    useCycleStore.setState({ currentCycle: { periodStartDate: today } });
    const renderer = await render();
    expect(subtitle(renderer)).toBe('Day 1 of 28');
    await press(renderer, 'Spring');
    expect(subtitle(renderer)).toBe('Day 6 of 28');
    expect(useCycleStore.getState().currentCycle).toEqual({ periodStartDate: today });
  });

  it('steps through the day’s paintings', async () => {
    const renderer = await render();
    await press(renderer, 'Summer'); // reference day 14, two paintings
    const line = () => texts(renderer).find((text) => text.startsWith('Day 14 ·'))!;
    const first = line().split(' · ').pop();
    const count = SKY_DAYS[14].length;

    await press(renderer, `Sky ${SKY_DAYS[14].indexOf(first as never) + 1}/${count}`);
    const second = line().split(' · ').pop();
    expect(second).not.toBe(first);
    expect(SKY_DAYS[14]).toContain(second);
  });
});
