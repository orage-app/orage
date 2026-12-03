import { act, create, ReactTestRenderer } from 'react-test-renderer';
import { Text } from 'react-native';
import { getMoodIcon } from '../../../content/moodIcons';
import { getMoodChoices } from '../../../domain/journal';
import { colors } from '../../../theme';
import { MoodBoard } from '../MoodBubbles';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const [picked, other] = getMoodChoices('menstrual', false);
const labelOf = (id: string) => getMoodIcon(id)?.label ?? id;

function render(moods: string[], onChange: (moods: string[]) => void = () => {}) {
  let tree!: ReactTestRenderer;
  act(() => {
    tree = create(<MoodBoard moods={moods} skyPhase="menstrual" seed="2026-10-19" onChange={onChange} />);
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

// Pain test MIN-8: two taps landing in the same breath (a second finger, a double event) used to
// compute from the same render snapshot, so the first pick was overwritten.
describe('MoodBoard picks', () => {
  it('keeps both moods from two taps in one batch', () => {
    const picked2 = getMoodChoices('menstrual', false)[2] ?? getMoodChoices('menstrual', false)[1];
    const changes: string[][] = [];
    const tree = render([], (moods) => changes.push([...moods]));
    const tap = (id: string) => tree.root.findAll((n) => n.props.onTap && n.props.spot?.id === id)[0].props.onTap(id);
    act(() => {
      tap(picked);
      tap(picked2);
    });
    expect(changes.at(-1)).toEqual([picked, picked2]);
  });
});

// Tester T7: a held sticker's name ran into the stickers around it.
describe('MoodBoard sticker names', () => {
  it('shows a sticker’s name on a white pill', () => {
    const tree = render([]);
    const pill = tree.root.find((n) => typeof n.type === 'string' && n.props.testID === `mood-name-${other}`);
    const style = Object.assign({}, ...[pill.props.style].flat());
    expect(style.backgroundColor).toBe(colors.surfaceSolid);
    expect(pill.findByType(Text).props.children).toBe(labelOf(other));
  });
});
