import { Text, View } from 'react-native';
import { act, create, ReactTestRenderer } from 'react-test-renderer';
import { gradients } from '../../../theme';
import { InkOnSky, ScrollScreen } from '../ScreenBackground';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 24, right: 0, bottom: 0, left: 0 }),
}));

function render(reveal: boolean) {
  let tree!: ReactTestRenderer;
  act(() => {
    tree = create(
      <ScrollScreen gradient={gradients.homeSpring} reveal={reveal} backdrop={<View testID="sky" />}>
        <Text>Header</Text>
        <InkOnSky>
          <Text>Autumn</Text>
        </InkOnSky>
      </ScrollScreen>
    );
  });
  return tree;
}

const flat = (style: unknown) => Object.assign({}, ...[style].flat(Infinity).filter(Boolean));

// The user's Figma (2026-10-22): the season title multiplied into the sky. A blended view only mixes
// with what its own parent drew before it (Android), so the multiply must sit on the sky's sibling.
describe('InkOnSky', () => {
  it.each([true, false])('multiplies the title’s block, a sibling of the sky (reveal %s)', (reveal) => {
    const tree = render(reveal);
    const blended = hosts(tree).filter((n) => flat(n.props.style).mixBlendMode);
    expect(blended).toHaveLength(1);
    const [block] = blended;
    expect(flat(block.props.style).mixBlendMode).toBe('multiply');
    expect(block.findAll((n) => n.props.children === 'Autumn').length).toBeGreaterThan(0);
    const sky = hosts(tree).find((n) => n.props.testID === 'sky')!;
    expect(hostParent(block)).toBe(hostParent(sky));
  });
});

type Node = ReactTestRenderer['root'];
const hosts = (tree: ReactTestRenderer) => tree.root.findAll((n) => typeof n.type === 'string');
function hostParent(node: Node) {
  let parent = node.parent;
  while (parent && typeof parent.type !== 'string') parent = parent.parent;
  return parent;
}
