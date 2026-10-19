import { Text } from 'react-native';
import { act, create, ReactTestRenderer } from 'react-test-renderer';
import { Button, Card, Chip } from '../../../components/ui';
import LengthPicker from '../LengthPicker';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

jest.mock('../../../components/Icon', () => () => null);

function render(element: React.ReactElement) {
  let tree!: ReactTestRenderer;
  act(() => {
    tree = create(element);
  });
  return tree;
}
const texts = (tree: ReactTestRenderer) => tree.root.findAllByType(Text).map((t) => t.props.children);

describe('LengthPicker', () => {
  // TEST_FINDINGS P2: "It varies a lot" looks like "I’m not sure of the exact day", a plain link under
  // the card, not a chip inside it.
  it('offers "It varies a lot" as a plain link under the card', () => {
    const onVaries = jest.fn();
    const tree = render(<LengthPicker kind="cycle" value={28} onChange={() => {}} onVaries={onVaries} />);
    expect(tree.root.findAllByType(Chip)).toHaveLength(0);
    const link = tree.root.findByType(Button);
    expect(link.props).toMatchObject({ variant: 'link', label: 'It varies a lot' });
    expect(tree.root.findByType(Card).findAllByType(Button)).toHaveLength(0);
    act(() => link.props.onPress());
    expect(onVaries).toHaveBeenCalledTimes(1);
  });

  it('reads "It varies" once picked, and the storm’s picker has no link', () => {
    expect(texts(render(<LengthPicker kind="cycle" value={28} onChange={() => {}} varies onVaries={() => {}} />))).toContain(
      'It varies'
    );
    expect(render(<LengthPicker kind="storm" value={5} onChange={() => {}} />).root.findAllByType(Button)).toHaveLength(0);
  });
});
