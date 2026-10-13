import { Text } from 'react-native';
import { act, create, ReactTestRenderer } from 'react-test-renderer';
import MissedLogCard from '../MissedLogCard';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

jest.mock('../../Icon', () => () => null);

const question = { index: 3, cycleStart: '2026-03-03', nextStart: '2026-04-28', likelyDay: '2026-03-31' };

describe('MissedLogCard', () => {
  it('asks about the long cycle, its last day the day before the next start', () => {
    let renderer!: ReactTestRenderer;
    act(() => {
      renderer = create(<MissedLogCard question={question} onAdd={() => {}} onKeep={() => {}} />);
    });
    const texts = renderer.root.findAllByType(Text).map((t) => t.props.children);
    expect(texts).toContain('A long stretch between storms');
    expect(texts).toContain('Mar 3 – Apr 27, 56 days. Did a storm pass without being logged?');
  });

  it('answers with Add a storm or No, it was just long', () => {
    const onAdd = jest.fn();
    const onKeep = jest.fn();
    let renderer!: ReactTestRenderer;
    act(() => {
      renderer = create(<MissedLogCard question={question} onAdd={onAdd} onKeep={onKeep} />);
    });
    // The Button whose label it is.
    const press = (label: string) =>
      act(() => renderer.root.find((n) => n.props.label === label && typeof n.props.onPress === 'function').props.onPress());
    press('Add a storm');
    press('No, it was just long');
    expect(onAdd).toHaveBeenCalledTimes(1);
    expect(onKeep).toHaveBeenCalledTimes(1);
  });
});
