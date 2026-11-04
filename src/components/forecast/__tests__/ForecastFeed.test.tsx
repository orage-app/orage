import { StyleSheet, Text } from 'react-native';
import { act, create, ReactTestRenderer } from 'react-test-renderer';
import { addDays, monthOf, shiftMonth } from '../../../domain/dateMath';
import { CycleRecord } from '../../../domain/types';
import { colors, sizes } from '../../../theme';
import ForecastFeed from '../ForecastFeed';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, right: 0, bottom: 0, left: 0 }) }));
jest.mock('../../Icon', () => () => null);

const todayISO = '2026-10-19';
const history: CycleRecord[] = [0, 1, 2, 3].map((i) => {
  const start = addDays('2026-06-01', i * 28);
  return { periodStartDate: start, periodEndDate: addDays(start, 4) };
});
const currentCycle = { periodStartDate: addDays('2026-06-01', 4 * 28), periodEndDate: addDays('2026-06-01', 4 * 28 + 4) };

// TEST_FINDINGS P16: a season header's dates sat low in its coloured band.
describe('ForecastFeed season headers', () => {
  it('centre their dates in the band', () => {
    let tree!: ReactTestRenderer;
    act(() => {
      tree = create(
        <ForecastFeed
          settings={{ averageCycleLength: 28, averagePeriodLength: 5 }}
          currentCycle={currentCycle}
          history={history}
          lightRainDays={[]}
          logsByDate={{}}
          todayISO={todayISO}
          earliest={shiftMonth(monthOf(todayISO), -12)}
          latest={shiftMonth(monthOf(todayISO), 6)}
          onOpenDay={() => {}}
          onOpenStorm={() => {}}
          onTodayVisibleChange={() => {}}
        />
      );
    });
    const tints = Object.values(colors.phaseTint);
    const headers = tree.root.findAll(
      (node) =>
        (node.type as unknown) === 'View' &&
        tints.includes(StyleSheet.flatten(node.props.style)?.backgroundColor) &&
        StyleSheet.flatten(node.props.style)?.height === sizes.forecastFeedHeader
    );
    expect(headers.length).toBeGreaterThan(0);
    for (const header of headers) {
      const style = StyleSheet.flatten(header.props.style);
      expect(style.justifyContent).toBe('center');
      expect(style.paddingTop ?? style.paddingVertical ?? 0).toBe(style.paddingBottom ?? style.paddingVertical ?? 0);
      expect(header.findAllByType(Text)).toHaveLength(1);
    }
    // Rows draw their icon a frame later: unmount so that frame never lands after the test.
    act(() => tree.unmount());
  });
});
