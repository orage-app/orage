import { act, create, ReactTestRenderer } from 'react-test-renderer';
import { PassedCycle } from '../../../domain/forecast';
import { PassedCycleRow } from '../CycleRow';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

jest.mock('../../Icon', () => () => null);

const cycle: PassedCycle = {
  startDate: '2026-03-03',
  endDate: '2026-03-07',
  endLogged: true,
  stormDays: 5,
  cycleLength: 28,
};

describe('PassedCycleRow', () => {
  it('tells a screen reader the row opens the storm, not that it changes it', () => {
    let renderer!: ReactTestRenderer;
    act(() => {
      renderer = create(<PassedCycleRow cycle={cycle} onPress={() => {}} />);
    });
    const row = renderer.root.find((n) => n.props.accessibilityRole === 'button' && typeof n.props.onPress === 'function');
    expect(row.props.accessibilityLabel).toBe('Mar 3 – Mar 7, 5 days · 28-day cycle');
    expect(row.props.accessibilityHint).toBe('Opens this storm');
  });
});
