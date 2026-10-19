import { act, create, ReactTestRenderer } from 'react-test-renderer';
import { getMoodIcon } from '../../../content/moodIcons';
import { getMoodChoices } from '../../../domain/journal';
import { MoodBoard } from '../MoodBubbles';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const [picked, other] = getMoodChoices('menstrual', false);
const labelOf = (id: string) => getMoodIcon(id)?.label ?? id;

function render(moods: string[]) {
  let tree!: ReactTestRenderer;
  act(() => {
    tree = create(<MoodBoard moods={moods} skyPhase="menstrual" seed="2026-10-19" onChange={() => {}} />);
  });
  // The pile lays itself out once it knows its width.
  const pile = tree.root.findAll((node) => typeof node.type === 'string' && node.props.onLayout)[1];
  act(() => pile.props.onLayout({ nativeEvent: { layout: { x: 0, y: 200, width: 320, height: 300 } } }));
  return tree;
}

// What a screen reader can reach: labelled views not under a hidden one.
function readable(tree: ReactTestRenderer, label: string) {
  return tree.root.findAll((node) => {
    if (typeof node.type !== 'string' || node.props.accessibilityLabel !== label) return false;
    for (let n: typeof node | null = node; n; n = n.parent) {
      if (n.props.importantForAccessibility === 'no-hide-descendants') return false;
    }
    return true;
  });
}

// TEST_FINDINGS E10: a picked mood was read twice, in its slot and in the pile.
describe('MoodBoard for screen readers', () => {
  it('reads a picked mood once, in its slot, as selected', () => {
    const nodes = readable(render([picked]), labelOf(picked));
    expect(nodes).toHaveLength(1);
    expect(nodes[0].props.accessibilityState).toEqual({ selected: true });
  });

  it('still reads a mood that isn’t picked, in the pile', () => {
    expect(readable(render([picked]), labelOf(other))).toHaveLength(1);
  });
});
