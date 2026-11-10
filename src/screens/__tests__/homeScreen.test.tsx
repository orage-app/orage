jest.mock('react-native-mmkv', () => {
  const { createMockMMKV } = jest.requireActual('react-native-mmkv/lib/createMMKV/createMockMMKV');
  return { createMMKV: () => createMockMMKV() };
});

// The Update sheet opens through its BottomSheetModal ref; recording present() says it opened.
const mockPresent = jest.fn();
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }));
jest.mock('../../store/notifications', () => ({
  notificationsSupported: false,
  getNotificationPermission: () => Promise.resolve('denied'),
  requestNotificationPermission: () => Promise.resolve('denied'),
  openNotificationSettings: () => Promise.resolve(),
}));
jest.mock('@gorhom/bottom-sheet', () => {
  const React = jest.requireActual('react');
  const BottomSheetModal = React.forwardRef(function BottomSheetModal(_props: Record<string, unknown>, ref: React.Ref<unknown>) {
    React.useImperativeHandle(
      ref,
      () => ({ present: mockPresent, dismiss: jest.fn() }),
      []
    );
    return null;
  });
  return { BottomSheetModal };
});

const mockSetParams = jest.fn();
const mockRoute: { params: { openUpdate?: number } } = { params: {} };
jest.mock('@react-navigation/native', () => ({
  useNavigation: () => ({ setParams: mockSetParams, navigate: jest.fn(), preload: jest.fn() }),
  useRoute: () => mockRoute,
}));

import { act, create, ReactTestRenderer } from 'react-test-renderer';
import { getTodayISO } from '../../domain/dateMath';
import { useCycleStore } from '../../store/cycleStore';
import HomeScreen from '../HomeScreen';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

// A storm under way today, so the banner (and its Update sheet) is on Home.
beforeEach(() => {
  mockPresent.mockClear();
  mockSetParams.mockClear().mockImplementation((params: { openUpdate?: number }) => {
    mockRoute.params = { ...mockRoute.params, ...params };
  });
  useCycleStore.setState({
    settings: { averageCycleLength: 28, averagePeriodLength: 5 },
    currentCycle: { periodStartDate: getTodayISO() },
    history: [],
  });
});

// Pain test MIN-2: the openUpdate param stayed in the route, so any remount of the banner (a
// language change keys the NavigationContainer, or the banner left and came back) fired it again
// and the Update sheet opened on its own. Home clears the param once the banner has picked it up.
describe('HomeScreen openUpdate param', () => {
  it('opens the Update sheet for a tapped reminder once, not again on a remount', async () => {
    mockRoute.params = { openUpdate: 1 };
    let renderer!: ReactTestRenderer;
    await act(async () => {
      renderer = create(<HomeScreen />);
    });
    expect(mockPresent).toHaveBeenCalledTimes(1);
    expect(mockSetParams).toHaveBeenCalledWith({ openUpdate: undefined });

    // The whole tree remounts; the route keeps its params, but this one is gone now.
    await act(async () => {
      renderer.unmount();
      renderer = create(<HomeScreen />);
    });
    expect(mockPresent).toHaveBeenCalledTimes(1);
  });

  it('never opens the sheet without a param', async () => {
    mockRoute.params = {};
    await act(async () => {
      create(<HomeScreen />);
    });
    expect(mockPresent).not.toHaveBeenCalled();
  });
});
