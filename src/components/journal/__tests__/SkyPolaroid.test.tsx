import { Text } from 'react-native';
import { act, create, ReactTestRenderer } from 'react-test-renderer';
import SkyPolaroid, { skyCaption } from '../SkyPolaroid';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

// TEST_FINDINGS E39: "Between seasons · Storm incoming" didn't fit the card's one line; the
// caption keeps only the weather word.
describe('SkyPolaroid caption', () => {
  const sky = { painting: 'day-17-b', phase: 'late', weather: 'Storm incoming' } as const;

  it('shows only the weather word', () => {
    expect(skyCaption(sky)).toBe('Storm incoming');
  });

  it('renders no season name', () => {
    let tree!: ReactTestRenderer;
    act(() => {
      tree = create(<SkyPolaroid sky={sky} />);
    });
    const texts = tree.root.findAllByType(Text).map((t) => t.props.children);
    expect(texts).toEqual(['Storm incoming']);
  });
});
