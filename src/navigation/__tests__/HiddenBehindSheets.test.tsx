import { createRef } from 'react';
import { Text, View } from 'react-native';
import { BottomSheetModal } from '@gorhom/bottom-sheet';
import { act, create, ReactTestRenderer } from 'react-test-renderer';
import SheetModal from '../../components/ui/SheetModal';
import { useOpenSheets } from '../../components/ui/openSheets';
import HiddenBehindSheets from '../HiddenBehindSheets';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

// gorhom's sheet: the test moves it up and away through the props it was given.
const mockSheets: { onChange: (i: number) => void; onDismiss: () => void }[] = [];
jest.mock('@gorhom/bottom-sheet', () => {
  const BottomSheetModal = (props: { onChange: (i: number) => void; onDismiss: () => void; children: unknown }) => {
    mockSheets.push(props);
    return props.children;
  };
  return { BottomSheetModal, BottomSheetView: ({ children }: { children: unknown }) => children, BottomSheetBackdrop: () => null };
});
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, right: 0, bottom: 0, left: 0 }) }));
jest.mock('../../hooks/useHardwareBack', () => ({ useHardwareBack: () => {} }));


function renderApp() {
  let tree!: ReactTestRenderer;
  act(() => {
    tree = create(
      <>
        <HiddenBehindSheets>
          <Text>Home</Text>
        </HiddenBehindSheets>
        <SheetModal sheetRef={createRef<BottomSheetModal>()}>
          <Text>Update</Text>
        </SheetModal>
      </>
    );
  });
  return tree;
}
const screenProps = (tree: ReactTestRenderer) => tree.root.findAllByType(View)[0].props;

// TEST_FINDINGS E20: TalkBack could wander behind a small sheet (Update, Delete my data, restore,
// the journal offer). E9 covered only the route sheets.
describe('screens behind a small sheet', () => {
  beforeEach(() => {
    mockSheets.length = 0;
    useOpenSheets.setState({ count: 0 });
  });

  it('are hidden from screen readers while the sheet is up, readable again once it’s gone', () => {
    const tree = renderApp();
    expect(screenProps(tree)).toMatchObject({ importantForAccessibility: 'auto' });

    act(() => mockSheets.at(-1)!.onChange(0));
    expect(useOpenSheets.getState().count).toBe(1);
    expect(screenProps(tree)).toMatchObject({ accessibilityElementsHidden: true, importantForAccessibility: 'no-hide-descendants' });

    // Moving between heights counts once.
    act(() => mockSheets.at(-1)!.onChange(0));
    expect(useOpenSheets.getState().count).toBe(1);

    act(() => mockSheets.at(-1)!.onDismiss());
    expect(useOpenSheets.getState().count).toBe(0);
    expect(screenProps(tree)).toMatchObject({ accessibilityElementsHidden: false, importantForAccessibility: 'auto' });
  });

  it('a sheet closed by a drag (onChange -1) counts as gone too', () => {
    renderApp();
    act(() => mockSheets.at(-1)!.onChange(0));
    act(() => mockSheets.at(-1)!.onChange(-1));
    expect(useOpenSheets.getState().count).toBe(0);
  });

  it('a sheet taken away while up (its screen gone) no longer counts', () => {
    const tree = renderApp();
    act(() => mockSheets.at(-1)!.onChange(0));
    act(() => tree.unmount());
    expect(useOpenSheets.getState().count).toBe(0);
  });

  it('the count never goes below zero', () => {
    useOpenSheets.getState().closed();
    expect(useOpenSheets.getState().count).toBe(0);
  });
});
