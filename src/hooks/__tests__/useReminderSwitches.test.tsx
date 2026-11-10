jest.mock('react-native-mmkv', () => {
  const { createMockMMKV } = jest.requireActual('react-native-mmkv/lib/createMMKV/createMockMMKV');
  return { createMMKV: () => createMockMMKV() };
});

// The phone: its permission, its prompt and its settings page.
let mockPermission: 'granted' | 'denied' | 'blocked' = 'denied';
let mockPromptAnswer: 'granted' | 'denied' | 'blocked' = 'granted';
const mockOpenSettings = jest.fn(() => Promise.resolve());
const mockRequest = jest.fn(async () => {
  mockPermission = mockPromptAnswer;
  return mockPermission;
});
jest.mock('../../store/notifications', () => ({
  getNotificationPermission: () => Promise.resolve(mockPermission),
  requestNotificationPermission: () => mockRequest(),
  openNotificationSettings: () => mockOpenSettings(),
}));

import { AppState } from 'react-native';
import { act, create, ReactTestRenderer } from 'react-test-renderer';
import { DEFAULT_REMINDER_PREFS } from '../../domain/reminders';
import { usePrefsStore } from '../../store/prefsStore';
import { ReminderSwitches, useReminderSwitches } from '../useReminderSwitches';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const TODAY = '2026-10-19';
let appStateListener: ((state: string) => void) | null = null;
jest.spyOn(AppState, 'addEventListener').mockImplementation((_, listener) => {
  appStateListener = listener as (state: string) => void;
  return { remove: () => {} } as ReturnType<typeof AppState.addEventListener>;
});

const probe = {} as { switches: ReminderSwitches }; // the hook's latest result
let renderer: ReactTestRenderer | null = null;
function Probe() {
  probe.switches = useReminderSwitches(TODAY);
  return null;
}

async function mount() {
  await act(async () => {
    renderer = create(<Probe />);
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
  mockPromptAnswer = 'granted';
  mockOpenSettings.mockClear();
  mockRequest.mockClear();
  usePrefsStore.setState({ reminders: DEFAULT_REMINDER_PREFS });
});

// TEST_FINDINGS P8: once blocked, turning a switch on did nothing you could see.
describe('useReminderSwitches', () => {
  it('asks the phone while Android still allows the prompt', async () => {
    await mount();
    await act(() => probe.switches.switchReminder('journal', true));
    expect(mockRequest).toHaveBeenCalledTimes(1);
    expect(enabled().journal).toBe(true);
    expect(probe.switches.isOn('journal')).toBe(true);
    expect(probe.switches.showBlocked).toBe(false);
  });

  it('refused at the prompt: the switch stays off and the card shows', async () => {
    mockPromptAnswer = 'blocked';
    await mount();
    await act(() => probe.switches.switchReminder('stormComing', true));
    expect(enabled().stormComing).toBe(false);
    expect(probe.switches.showBlocked).toBe(true);
    expect(mockOpenSettings).not.toHaveBeenCalled();
  });

  it('once blocked, a switch opens the phone’s settings, and comes on when allowed there', async () => {
    mockPermission = 'blocked';
    await mount();
    await act(() => probe.switches.switchReminder('stormLate', true));
    expect(mockRequest).not.toHaveBeenCalled();
    expect(mockOpenSettings).toHaveBeenCalledTimes(1);
    expect(probe.switches.showBlocked).toBe(true);

    mockPermission = 'granted';
    await comeBack();
    expect(enabled().stormLate).toBe(true);
    expect(probe.switches.isOn('stormLate')).toBe(true);
    expect(probe.switches.showBlocked).toBe(false);
  });

  // Pain test MIN-7: a return to the app still blocked used to eat the waiting switch, so the
  // allowance coming later never switched it on. It waits for the allowance however long that
  // takes; taking the switch back off is what cancels it.
  it('a switch sent to the phone’s settings comes on whenever the allowance arrives', async () => {
    mockPermission = 'blocked';
    await mount();
    await act(() => probe.switches.switchReminder('stormLate', true));
    await comeBack(); // a quick look at Orage on the way, still blocked
    expect(enabled().stormLate).toBe(false);
    expect(probe.switches.showBlocked).toBe(true);
    mockPermission = 'granted';
    await comeBack();
    expect(enabled().stormLate).toBe(true);
    expect(probe.switches.isOn('stormLate')).toBe(true);
  });

  it('a switch taken back off while waiting never comes on by itself', async () => {
    mockPermission = 'blocked';
    await mount();
    await act(() => probe.switches.switchReminder('stormLate', true)); // off to the phone's settings
    await act(() => probe.switches.switchReminder('stormLate', false)); // she takes it back
    mockPermission = 'granted';
    await comeBack();
    expect(enabled().stormLate).toBe(false);
  });

  it('while blocked, the kept choices show off, and come back once allowed', async () => {
    usePrefsStore.setState({ reminders: { ...DEFAULT_REMINDER_PREFS, enabled: { ...DEFAULT_REMINDER_PREFS.enabled, journal: true } } });
    mockPermission = 'blocked';
    await mount();
    expect(probe.switches.isOn('journal')).toBe(false);
    expect(probe.switches.showBlocked).toBe(true);
    mockPermission = 'granted';
    await comeBack();
    expect(probe.switches.isOn('journal')).toBe(true);
  });

  it('switching off never asks the phone', async () => {
    usePrefsStore.setState({ reminders: { ...DEFAULT_REMINDER_PREFS, enabled: { ...DEFAULT_REMINDER_PREFS.enabled, journal: true } } });
    mockPermission = 'blocked';
    await mount();
    await act(() => probe.switches.switchReminder('journal', false));
    expect(enabled().journal).toBe(false);
    expect(mockOpenSettings).not.toHaveBeenCalled();
    expect(mockRequest).not.toHaveBeenCalled();
  });
});
