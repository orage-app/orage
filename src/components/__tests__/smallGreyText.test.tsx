import { StyleSheet, Text } from 'react-native';
import { act, ReactTestRenderer } from 'react-test-renderer';
import { createMounted, unmountAll } from '../../testing/mounted';
import { PassedCycleRow } from '../cycles/CycleRow';
import DayTiles from '../home/DayTiles';
import ForecastDayRow from '../forecast/ForecastDayRow';
import { colors, typography } from '../../theme';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
afterEach(unmountAll);

jest.mock('../Icon', () => () => null);

function styleOf(element: React.ReactElement, text: string) {
  let tree!: ReactTestRenderer;
  act(() => {
    tree = createMounted(element);
  });
  const node = tree.root.findAllByType(Text).find((t) => t.props.children === text);
  if (!node) throw new Error(`No text "${text}"`);
  return StyleSheet.flatten(node.props.style);
}

const weather = { icon: 'sun' as const, label: 'Bright skies' };

// TEST_FINDINGS E26: the small grey lines take the label style (13), as in the user's mockups;
// at 15, "28-day cycle" wrapped "cycle" alone beside a wide sunny-peak pill.
describe('small grey text', () => {
  it('a past storm’s detail', () => {
    const cycle = { startDate: '2026-09-01', endDate: '2026-09-05', endLogged: true, stormDays: 5, cycleLength: 28, sunnyPeak: '2026-09-30' };
    expect(styleOf(<PassedCycleRow cycle={cycle} />, '5 days · 28-day cycle')).toMatchObject({
      fontSize: typography.label.fontSize,
      color: colors.textTertiary,
    });
  });

  it('the word under Today, Tomorrow… on Home', () => {
    const days = [{ date: '2026-10-22', label: 'Today', weather }];
    expect(styleOf(<DayTiles days={days} />, 'Bright skies')).toMatchObject({
      fontSize: typography.label.fontSize,
      color: colors.textSecondary,
    });
  });

  it('the weather word of a Forecast list row', () => {
    const day = { date: '2026-10-22', phase: 'follicular' as const, cycleDay: 8, weather, isToday: false };
    const link = { canOpen: false, hasPage: false, label: '' };
    expect(styleOf(<ForecastDayRow day={day} link={link} onPress={() => {}} />, 'Bright skies')).toMatchObject({
      fontSize: typography.label.fontSize,
      color: colors.textSecondary,
    });
  });
});

// TEST_FINDINGS E40: the list's notebook never showed (the list starts today, where the dot sits);
// the user dropped it. A past row with a page shows no mark.
describe('Forecast list row', () => {
  it('marks no journal page', () => {
    const day = { date: '2026-10-20', phase: 'follicular' as const, cycleDay: 6, weather, isToday: false };
    const link = { canOpen: true, hasPage: true, label: 'Open the journal page' };
    let tree!: ReactTestRenderer;
    act(() => {
      tree = createMounted(<ForecastDayRow day={day} link={link} onPress={() => {}} />);
    });
    expect(JSON.stringify(tree.toJSON())).not.toMatch(/notebook/);
    expect(tree.root.findAll((n) => n.props.name === 'notebook')).toHaveLength(0);
  });
});
