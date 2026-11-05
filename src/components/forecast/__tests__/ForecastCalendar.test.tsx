import { ScrollView, Text } from 'react-native';
import { Path } from 'react-native-svg';
import { act, create, ReactTestInstance, ReactTestRenderer } from 'react-test-renderer';
import { addDays, monthOf, shiftMonth } from '../../../domain/dateMath';
import { CycleRecord, DayLog } from '../../../domain/types';
import { colors, sizes } from '../../../theme';
import { Badge } from '../../ui';
import { TODAY_RING_PATH } from '../../ui/TodayRing';
import ForecastCalendar from '../ForecastCalendar';
import { seasonName } from '../labels';
import MonthSwitcher from '../MonthSwitcher';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, right: 0, bottom: 0, left: 0 }) }));
// Counts icon mounts: the hand-drawn SVGs are the calendar's heaviest part.
const mockIcons = { mounts: 0 };
jest.mock('../../Icon', () => {
  const { createElement, useEffect } = jest.requireActual('react');
  // Shows which icon a day draws (a written page draws the notebook).
  return function MockIcon({ name }: { name: string }) {
    useEffect(() => {
      mockIcons.mounts++;
    }, []);
    return createElement('mock-icon', { name });
  };
});
jest.mock('../../ui', () => {
  const { View } = jest.requireActual('react-native');
  const Pass = ({ children }: { children?: unknown }) => children ?? null;
  const { default: TodayRing } = jest.requireActual('../../ui/TodayRing');
  return { Badge: () => null, Card: View, Divider: () => null, Row: () => null, PressableScale: Pass, TodayRing };
});

// Steady storms of 8 days every 28 (TEST_FINDINGS P6 / P9).
const todayISO = '2026-10-19';
const history: CycleRecord[] = [0, 1, 2, 3].map((i) => {
  const start = addDays('2026-06-01', i * 28);
  return { periodStartDate: start, periodEndDate: addDays(start, 7) };
});
const currentCycle = { periodStartDate: addDays('2026-06-01', 4 * 28), periodEndDate: addDays('2026-06-01', 4 * 28 + 7) };

function calendar(logsByDate: Record<string, DayLog> = {}) {
  return (
    <ForecastCalendar
      settings={{ averageCycleLength: 28, averagePeriodLength: 8 }}
      currentCycle={currentCycle}
      history={history}
      lightRainDays={[]}
      logsByDate={logsByDate}
      todayISO={todayISO}
      earliest={shiftMonth(monthOf(todayISO), -12)}
      latest={shiftMonth(monthOf(todayISO), 12)}
      onOpenDay={() => {}}
      onOpenStorm={() => {}}
      onTodayVisibleChange={() => {}}
    />
  );
}

// The day bands: absolutely placed behind a day, reaching a hairline into the next one (right < 0).
type Style = { position?: string; right?: number } | undefined;
const bands = (tree: ReactTestRenderer) =>
  tree.root.findAll(
    (node) =>
      (node.type as unknown) === 'View' &&
      [node.props.style].flat(3).some((s: Style) => s?.position === 'absolute' && s.right !== undefined && s.right < 0)
  ).length;

describe('ForecastCalendar', () => {
  it('bands only winter and summer days, never the storm’s range (P6)', () => {
    let tree!: ReactTestRenderer;
    act(() => {
      tree = create(calendar());
    });
    // A month of steady 28-day cycles: one 8-day winter and a 3-day summer, give or take a cycle's edge.
    expect(bands(tree)).toBeLessThanOrEqual(2 * (8 + 3));
    // Months ahead too, where the range widened to most of the month.
    act(() => tree.root.findByType(MonthSwitcher).props.onChange(shiftMonth(monthOf(todayISO), 4), 1));
    expect(bands(tree)).toBeLessThanOrEqual(2 * (8 + 3));
    expect(JSON.stringify(tree.toJSON())).not.toMatch(/possible/i);
  });

  it('switches month in place, mounting no new icons (P9)', () => {
    let tree!: ReactTestRenderer;
    act(() => {
      tree = create(calendar());
    });
    const before = mockIcons.mounts;
    for (let i = 1; i <= 3; i++) {
      act(() => tree.root.findByType(MonthSwitcher).props.onChange(shiftMonth(monthOf(todayISO), i), 1));
    }
    // Every cell keeps its icon; only a sixth week row appearing may add a few.
    expect(mockIcons.mounts - before).toBeLessThanOrEqual(7 * 3);
  });

  it('keeps the month switcher out of the scroll, the legend under the day card (P18, P19)', () => {
    let tree!: ReactTestRenderer;
    act(() => {
      tree = create(calendar());
    });
    const inScroll = (node: ReactTestInstance | null): boolean =>
      !!node && (node.type === ScrollView || inScroll(node.parent));
    expect(inScroll(tree.root.findByType(MonthSwitcher))).toBe(false);
    // In the scroll: the calendar, then the picked day's card (today), then the legend last.
    const scrolled = tree.root.findByType(ScrollView).props.children.filter(Boolean);
    expect(scrolled).toHaveLength(3);
    expect(scrolled[1].props.day.date).toBe(todayISO);
    const texts = tree.root.findByType(ScrollView).findAllByType(Text);
    expect(texts[texts.length - 1].props.children).toBe(seasonName('luteal'));
  });

  it('puts no gap between weeks: the bands’ insets space them (P21)', () => {
    let tree!: ReactTestRenderer;
    act(() => {
      tree = create(calendar());
    });
    const grid = tree.root.findByType(ScrollView).props.children.filter(Boolean)[0];
    expect([grid.props.style].flat(3).some((s: { gap?: number } | undefined) => s?.gap)).toBe(false);
  });

  it('marks the picked day with a white number on navy, today with a ring (both on open)', () => {
    let tree!: ReactTestRenderer;
    act(() => {
      tree = create(calendar());
    });
    const flat = (style: unknown) => Object.assign({}, ...[style].flat(3).filter(Boolean));
    const cellOf = (dateISO: string) =>
      tree.root.find(
        (node) =>
          node.props.accessibilityRole === 'button' &&
          node.findAllByType(Text).some((text) => text.props.children === Number(dateISO.slice(8)))
      );
    const fills = (cell: ReactTestInstance) =>
      cell.findAll((node) => (node.type as unknown) === 'View' && flat(node.props.style).backgroundColor === colors.handAccent);
    const rings = (cell: ReactTestInstance) => cell.findAllByType(Path).filter((node) => node.props.d === TODAY_RING_PATH);
    const numberColor = (cell: ReactTestInstance) => flat(cell.findByType(Text).props.style).color;

    // Today is picked on open: its number on navy, inside its ring.
    expect(fills(cellOf(todayISO))).toHaveLength(1);
    expect(rings(cellOf(todayISO))).toHaveLength(1);
    expect(numberColor(cellOf(todayISO))).toBe(colors.surfaceSolid);

    // Picking another day moves the fill; the ring stays on today.
    const other = addDays(todayISO, 3);
    act(() => cellOf(other).props.onPress());
    expect(fills(cellOf(other))).toHaveLength(1);
    expect(rings(cellOf(other))).toHaveLength(0);
    expect(numberColor(cellOf(other))).toBe(colors.surfaceSolid);
    expect(fills(cellOf(todayISO))).toHaveLength(0);
    expect(rings(cellOf(todayISO))).toHaveLength(1);
    expect(numberColor(cellOf(todayISO))).not.toBe(colors.surfaceSolid);
  });

  it('shows the notebook on a day with a written page, the weather on a rested one', () => {
    const written = addDays(todayISO, -2);
    const rested = addDays(todayISO, -3);
    let tree!: ReactTestRenderer;
    act(() => {
      tree = create(calendar({ [written]: { date: written, notes: 'Calm' }, [rested]: { date: rested, skipped: true } }));
    });
    const iconOf = (dateISO: string) => {
      const cell = tree.root.find(
        (node) =>
          node.props.accessibilityRole === 'button' &&
          node.findAllByType(Text).some((text) => text.props.children === Number(dateISO.slice(8)))
      );
      return cell.find((node) => (node.type as unknown) === 'mock-icon').props.name;
    };
    expect(iconOf(written)).toBe('notebook');
    expect(iconOf(rested)).not.toBe('notebook');
    expect(iconOf(addDays(todayISO, -4))).not.toBe('notebook');
    expect(tree.root.findAll((node) => (node.type as unknown) === 'mock-icon' && node.props.name === 'notebook')).toHaveLength(1);
  });

  it('keeps the day card’s title row as tall with or without the Today badge (P23)', () => {
    let tree!: ReactTestRenderer;
    act(() => {
      tree = create(calendar());
    });
    const flat = (style: unknown) => Object.assign({}, ...[style].flat(3).filter(Boolean));
    const title = tree.root.findByType(Badge).parent!;
    expect(flat(title.props.style).minHeight).toBe(sizes.badgeHeight);
  });
});
