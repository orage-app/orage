import { StyleSheet, Text } from 'react-native';
import { Path } from 'react-native-svg';
import { act, create, ReactTestInstance, ReactTestRenderer } from 'react-test-renderer';
import { formatLongDate, formatWeekdayDay } from '../../domain/dateMath';
import { colors, typography } from '../../theme';
import * as theme from '../../theme';
import ForecastDayRow from '../forecast/ForecastDayRow';
import StormCalendar from '../home/StormCalendar';
import { IconButton, PressableScale, ScreenTitle } from '../ui';
import { TODAY_RING_PATH } from '../ui/TodayRing';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

jest.mock('../Icon', () => () => null);

function render(element: React.ReactElement) {
  let tree!: ReactTestRenderer;
  act(() => {
    tree = create(element);
  });
  return tree;
}
const flat = (node: ReactTestInstance) => StyleSheet.flatten(node.props.style) ?? {};
// The native views only (each View shows up twice: the component and what it renders).
const views = (root: ReactTestInstance) => root.findAll((node) => (node.type as unknown) === 'View');
// Small round shapes: what a dot would be.
const dots = (root: ReactTestInstance) =>
  views(root).filter((node) => {
    const style = flat(node);
    return typeof style.width === 'number' && style.width <= 10 && style.width === style.height && !!style.backgroundColor;
  });

// One logic for the whole app's marks, all in navy: a fill is the picked day, a ring is today, the
// notebook is a written page, and a dot only says something is waiting (the journal button).
describe('marks', () => {
  it('has no orange left in the theme', () => {
    expect(JSON.stringify(theme).toLowerCase()).not.toContain('#ec8f0a');
    expect('accent' in colors).toBe(false);
  });

  it('the screen subtitle has no dot', () => {
    const tree = render(<ScreenTitle variant="display" title="Spring" subtitle="Day 8 of 28" />);
    expect(dots(tree.root)).toHaveLength(0);
  });

  it('the journal button’s dot is navy, and only while something is waiting', () => {
    const on = render(<IconButton icon="notebook" label="Journal" onPress={() => {}} marker />);
    const marker = dots(on.root);
    expect(marker).toHaveLength(1);
    expect(flat(marker[0]).backgroundColor).toBe(colors.handAccent);
    const off = render(<IconButton icon="notebook" label="Journal" onPress={() => {}} />);
    expect(dots(off.root)).toHaveLength(0);
  });

  it('the Forecast list writes today’s date in bold navy, with no dot', () => {
    const weather = { icon: 'sun' as const, label: 'Bright skies' };
    const link = { canOpen: false, hasPage: false, label: '' };
    const row = (isToday: boolean) =>
      render(
        <ForecastDayRow day={{ date: '2026-10-22', phase: 'follicular', cycleDay: 8, weather, isToday }} link={link} onPress={() => {}} />
      );
    const dateStyle = (tree: ReactTestRenderer) =>
      flat(tree.root.findAllByType(Text).find((node) => node.props.children === formatWeekdayDay('2026-10-22'))!);

    const today = row(true);
    const other = row(false);
    expect(dateStyle(today)).toMatchObject({ fontFamily: typography.bodyStrong.fontFamily, color: colors.handAccent });
    expect(dots(today.root)).toHaveLength(0);
    expect(dateStyle(other).fontFamily).toBe(typography.body.fontFamily);
    // The rows draw their icon a frame later: unmounted, they don't log after the test.
    act(() => {
      today.unmount();
      other.unmount();
    });
  });

  describe('the storm calendar, like the Forecast calendar', () => {
    const todayISO = '2026-10-14';
    const calendar = (value: string) =>
      render(<StormCalendar bounds={{ min: '2026-09-01', max: todayISO }} todayISO={todayISO} value={value} onChange={() => {}} />);
    const day = (tree: ReactTestRenderer, dateISO: string) =>
      tree.root.findAllByType(PressableScale).find((node) => node.props.accessibilityLabel === formatLongDate(dateISO))!;
    const fills = (cell: ReactTestInstance) => views(cell).filter((node) => flat(node).backgroundColor === colors.handAccent);
    const rings = (cell: ReactTestInstance) => cell.findAllByType(Path).filter((node) => node.props.d === TODAY_RING_PATH);
    const number = (cell: ReactTestInstance) => flat(cell.findByType(Text));

    it('marks the picked day with a white number on navy, and no dot', () => {
      const tree = calendar('2026-10-10');
      const picked = day(tree, '2026-10-10');
      expect(fills(picked)).toHaveLength(1);
      expect(rings(picked)).toHaveLength(0);
      expect(number(picked).color).toBe(colors.surfaceSolid);
      expect(dots(tree.root)).toHaveLength(0);
    });

    it('marks today with a navy ring, not a fill', () => {
      const today = day(calendar('2026-10-10'), todayISO);
      expect(rings(today)).toHaveLength(1);
      expect(fills(today)).toHaveLength(0);
      expect(number(today).color).not.toBe(colors.surfaceSolid);
    });

    it('shows both when today is picked: the fill inside the ring', () => {
      const today = day(calendar(todayISO), todayISO);
      expect(rings(today)).toHaveLength(1);
      expect(fills(today)).toHaveLength(1);
      expect(flat(fills(today)[0]).top).toBeGreaterThan(0);
    });
  });
});
