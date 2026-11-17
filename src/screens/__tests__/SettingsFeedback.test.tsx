jest.mock('react-native-mmkv', () => {
  const { createMockMMKV } = jest.requireActual('react-native-mmkv/lib/createMMKV/createMockMMKV');
  return { createMMKV: () => createMockMMKV() };
});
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
    React.useImperativeHandle(ref, () => ({ present: jest.fn(), dismiss: jest.fn() }), []);
    return null;
  });
  return { BottomSheetModal };
});
jest.mock('@react-navigation/native', () => ({ useNavigation: () => ({ navigate: jest.fn() }) }));
// Jest runs with __DEV__ on, so Settings would mount its dev tools (and their timers): left out here.
jest.mock('../../dev/SettingsDevTools', () => ({ __esModule: true, default: () => null }));
// PressableScale's reanimated wrapper hides its props from the tree; a plain Pressable presses fine.
jest.mock('../../components/ui/PressableScale', () => {
  const { Pressable } = jest.requireActual('react-native');
  return { __esModule: true, default: Pressable };
});

import { Linking, Text } from 'react-native';
import { act, create, ReactTestRenderer } from 'react-test-renderer';
import { getTodayISO } from '../../domain/dateMath';
import { t } from '../../i18n';
import { useCycleStore } from '../../store/cycleStore';
import SettingsScreen from '../SettingsScreen';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const openURL = jest.spyOn(Linking, 'openURL');

beforeEach(() => {
  openURL.mockReset();
  useCycleStore.setState({
    settings: { averageCycleLength: 28, averagePeriodLength: 5 },
    currentCycle: { periodStartDate: getTodayISO() },
    history: [],
  });
});

let mounted: ReactTestRenderer | undefined;
afterEach(() => {
  act(() => mounted?.unmount());
  mounted = undefined;
});

async function renderSettings() {
  let renderer!: ReactTestRenderer;
  await act(async () => {
    renderer = create(<SettingsScreen />);
  });
  mounted = renderer;
  return renderer;
}

const texts = (renderer: ReactTestRenderer) => renderer.root.findAllByType(Text).map((node) => node.props.children);

async function pressFeedback(renderer: ReactTestRenderer) {
  const row = renderer.root.findByProps({ accessibilityLabel: t('settings.feedback') });
  await act(async () => {
    await row.props.onPress();
  });
}

describe('Settings → Send feedback', () => {
  it('opens an email to hello@orage.app naming the build', async () => {
    openURL.mockResolvedValue(true);
    const renderer = await renderSettings();
    expect(texts(renderer)).toContain(t('settings.feedbackNote'));

    await pressFeedback(renderer);
    expect(openURL).toHaveBeenCalledTimes(1);
    const url = openURL.mock.calls[0][0];
    expect(url.startsWith('mailto:hello@orage.app?subject=')).toBe(true);
    expect(decodeURIComponent(url)).toContain('Orage 1.0.0 (');
    expect(texts(renderer)).toContain(t('settings.feedbackNote'));
  });

  it('gives the address instead when the phone has no email app', async () => {
    openURL.mockRejectedValue(new Error('no app for mailto'));
    const renderer = await renderSettings();

    await pressFeedback(renderer);
    expect(texts(renderer)).toContain(t('settings.feedbackNoMail'));
    expect(texts(renderer)).not.toContain(t('settings.feedbackNote'));
  });
});
