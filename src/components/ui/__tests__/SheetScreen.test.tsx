import { createRef } from 'react';
import { Text } from 'react-native';
import { act, create } from 'react-test-renderer';
import SheetScreen, { SheetHandle } from '../SheetScreen';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

// The navigator: one beforeRemove listener, and what the sheet asks of it once it's gone.
const mockNav = {
  beforeRemove: undefined as undefined | ((e: unknown) => void),
  calls: [] as unknown[],
};
jest.mock('@react-navigation/native', () => ({
  useNavigation: () => ({
    addListener: (_name: string, listener: (e: unknown) => void) => {
      mockNav.beforeRemove = listener;
      return () => {};
    },
    dispatch: (action: unknown) => mockNav.calls.push(action),
    goBack: () => mockNav.calls.push('goBack'),
  }),
}));

// gorhom's sheet: close() slides it away at once (onChange(-1)).
jest.mock('@gorhom/bottom-sheet', () => {
  const { forwardRef, useImperativeHandle } = jest.requireActual('react');
  const BottomSheet = forwardRef(
    ({ children, onChange }: { children: unknown; onChange: (i: number) => void }, ref: unknown) => {
      useImperativeHandle(ref, () => ({ close: () => onChange(-1), snapToIndex: () => {} }));
      return children;
    }
  );
  return { __esModule: true, default: BottomSheet, BottomSheetBackdrop: () => null, BottomSheetFooter: () => null };
});
jest.mock('react-native-reanimated', () => ({
  ...jest.requireActual('react-native-reanimated'),
  useAnimatedKeyboard: () => ({ height: { value: 0 } }),
}));
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, right: 0, bottom: 0, left: 0 }) }));

const reminder = { type: 'NAVIGATE', payload: { name: 'MainTabs' } };

function renderBlocked() {
  mockNav.calls = [];
  const asked = jest.fn();
  const sheet = createRef<SheetHandle>();
  act(() => {
    create(
      <SheetScreen ref={sheet} canClose={false} onBlockedClose={asked}>
        <Text>Draft</Text>
      </SheetScreen>
    );
  });
  const navigateAway = (action: unknown) => {
    const e = { data: { action }, preventDefault: jest.fn() };
    act(() => mockNav.beforeRemove?.(e));
    return e;
  };
  return { sheet, asked, navigateAway };
}

// TEST_FINDINGS E17: a reminder tapped over the journal with a draft.
describe('SheetScreen, closing while it asks first', () => {
  it('a navigation stopped to ask is carried out by Close on the card', () => {
    const { sheet, asked, navigateAway } = renderBlocked();
    const e = navigateAway(reminder);
    expect(e.preventDefault).toHaveBeenCalled();
    expect(asked).toHaveBeenCalledTimes(1);
    expect(mockNav.calls).toEqual([]);

    act(() => sheet.current?.forceClose());
    expect(mockNav.calls).toEqual([reminder]);
  });

  it('a later close asked by the sheet itself just goes back (Keep writing forgot the navigation)', () => {
    const { sheet, asked, navigateAway } = renderBlocked();
    navigateAway(reminder);
    // Keep writing: the card closes, nothing happens. Then the Close button, and Close on the card.
    act(() => sheet.current?.close());
    expect(asked).toHaveBeenCalledTimes(2);
    act(() => sheet.current?.forceClose());
    expect(mockNav.calls).toEqual(['goBack']);
  });

  it('Close on the card after the Close button goes back', () => {
    const { sheet } = renderBlocked();
    act(() => sheet.current?.close());
    act(() => sheet.current?.forceClose());
    expect(mockNav.calls).toEqual(['goBack']);
  });
});
