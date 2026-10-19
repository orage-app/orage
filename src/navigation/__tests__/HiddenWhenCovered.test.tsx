import { Text, View } from 'react-native';
import { act, create, ReactTestRenderer } from 'react-test-renderer';
import HiddenWhenCovered from '../HiddenWhenCovered';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let mockFocused = true;
jest.mock('@react-navigation/native', () => ({ useIsFocused: () => mockFocused }));

function render(focused: boolean) {
  mockFocused = focused;
  let tree!: ReactTestRenderer;
  act(() => {
    tree = create(
      <HiddenWhenCovered>
        <Text>Home</Text>
      </HiddenWhenCovered>
    );
  });
  return tree.root.findAllByType(View)[0].props;
}

// TEST_FINDINGS E9: TalkBack wandered onto Home behind the Journal sheet.
describe('HiddenWhenCovered', () => {
  it('hides the screen from screen readers while a sheet route covers it', () => {
    expect(render(false)).toMatchObject({ accessibilityElementsHidden: true, importantForAccessibility: 'no-hide-descendants' });
  });

  it('leaves it readable once it’s in front again', () => {
    expect(render(true)).toMatchObject({ accessibilityElementsHidden: false, importantForAccessibility: 'auto' });
  });
});
