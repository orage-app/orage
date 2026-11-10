jest.mock('react-native-mmkv', () => {
  const { createMockMMKV } = jest.requireActual('react-native-mmkv/lib/createMMKV/createMockMMKV');
  return { createMMKV: () => createMockMMKV() };
});

// The phone: its permission, its prompt and its settings page.
let mockPermission: 'granted' | 'denied' | 'blocked' = 'denied';
let mockPromptAnswer: 'granted' | 'denied' | 'blocked' = 'denied';
const mockOpenSettings = jest.fn(() => Promise.resolve());
const mockRequest = jest.fn(async () => {
  mockPermission = mockPromptAnswer;
  return mockPermission;
});
jest.mock('../../store/notifications', () => ({
  notificationsSupported: true,
  getNotificationPermission: () => Promise.resolve(mockPermission),
  requestNotificationPermission: () => mockRequest(),
  openNotificationSettings: () => mockOpenSettings(),
}));

import { AppState } from 'react-native';
import { act, create, ReactTestRenderer } from 'react-test-renderer';
import { DEFAULT_REMINDER_PREFS, NO_REMINDERS_OFFERED, ReminderOffer } from '../../domain/reminders';
import { usePrefsStore } from '../../store/prefsStore';
import { ReminderOfferState, useReminderOffer } from '../useReminderOffer';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let appStateListener: ((state: string) => void) | null = null;
jest.spyOn(AppState, 'addEventListener').mockImplementation((_, listener) => {
  appStateListener = listener as (state: string) => void;
  return { remove: () => {} };
});

const probe = {} as { offer: ReminderOfferState }; // the hook's latest result
let renderer: ReactTestRenderer | null = null;
function Probe({ which }: { which: ReminderOffer }) {
  probe.offer = useReminderOffer(which);
  return null;
}

async function mount(which: ReminderOffer = 'storm') {
  await act(async () => {
    renderer = create(<Probe which={which} />);
  });
}

// Back from the phone's settings.
async function comeBack() {
  await act(async () => appStateListener?.('active'));
}

const enabled = () => usePrefsStore.getState().reminders.enabled;

afterEach(() => {
  act(() => renderer?.unmount());
  renderer = null;
});

beforeEach(() => {
  mockPermission = 'denied';
  mockPromptAnswer = 'denied';
  mockOpenSettings.mockClear();
  mockRequest.mockClear();
  usePrefsStore.setState({ reminders: DEFAULT_REMINDER_PREFS, remindersOffered: { ...NO_REMINDERS_OFFERED } });
});

describe('useReminderOffer', () => {
  // Pain test MAJ-1: after Turn on → the phone said no → Not now, a permission granted elsewhere
  // (a Settings switch, the phone's settings) must not switch the declined group on.
  it('keeps the declined group off after Not now, even once notifications are granted', async () => {
    await mount();
    expect(probe.offer.visible).toBe(true);

    await act(() => probe.offer.turnOn()); // the phone's prompt: denied
    expect(probe.offer.refused).toBe(true);

    await act(() => probe.offer.notNow());
    expect(probe.offer.visible).toBe(false);

    mockPermission = 'granted'; // granted elsewhere while the app was away
    await comeBack();
    expect(enabled().stormComing).toBe(false);
    expect(enabled().stormLate).toBe(false);
    expect(enabled().stormStillLogged).toBe(false);
  });

  // The behaviour kept: she allowed the notifications in the phone's settings while the refused
  // offer was still showing, so she already said yes.
  it('switches the group on when permission is granted while the offer is still showing', async () => {
    await mount();
    await act(() => probe.offer.turnOn()); // refused, the offer keeps showing
    expect(probe.offer.refused).toBe(true);

    mockPermission = 'granted';
    await comeBack();
    expect(enabled().stormComing).toBe(true);
    expect(usePrefsStore.getState().remindersOffered.storm).toBe(true);
  });

  it('never re-offers after Not now', async () => {
    await mount();
    await act(() => probe.offer.notNow());
    expect(probe.offer.visible).toBe(false);
  });
});
