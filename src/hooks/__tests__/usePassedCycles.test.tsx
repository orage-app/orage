jest.mock('react-native-mmkv', () => {
  const { createMockMMKV } = jest.requireActual('react-native-mmkv/lib/createMMKV/createMockMMKV');
  return { createMMKV: () => createMockMMKV() };
});

import { act, create, ReactTestRenderer } from 'react-test-renderer';
import { PassedCycle } from '../../domain/forecast';
import { useCycleStore } from '../../store/cycleStore';
import { usePassedCycles } from '../usePassedCycles';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

describe('usePassedCycles', () => {
  it('works the list out again only when the log changes', () => {
    act(() => {
      useCycleStore.setState({
        settings: { averageCycleLength: 28, averagePeriodLength: 5 },
        currentCycle: { periodStartDate: '2026-09-26' },
        history: [{ periodStartDate: '2026-08-29', periodEndDate: '2026-09-02' }],
      });
    });
    const seen: PassedCycle[][] = [];
    function Probe({ tick }: { tick: number }) {
      seen.push(usePassedCycles());
      return <>{tick}</>;
    }
    let renderer!: ReactTestRenderer;
    act(() => {
      renderer = create(<Probe tick={0} />);
    });
    act(() => renderer.update(<Probe tick={1} />));
    expect(seen[1]).toBe(seen[0]);
    expect(seen[0]).toHaveLength(1);

    act(() => {
      useCycleStore.setState({ history: [], currentCycle: { periodStartDate: '2026-09-26' } });
    });
    expect(seen[seen.length - 1]).toEqual([]);
  });
});
