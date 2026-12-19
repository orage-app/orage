jest.mock('react-native-mmkv', () => {
  const { createMockMMKV } = jest.requireActual('react-native-mmkv/lib/createMMKV/createMockMMKV');
  return { createMMKV: () => createMockMMKV() };
});

// A stand-in for the phone's notification scheduler.
type Booked = { identifier: string; content: { title: string; body: string; data: Record<string, unknown> }; date?: Date };
const booked: Booked[] = [];
const permission = { granted: true, canAskAgain: true };
jest.mock('expo-notifications', () => ({
  setNotificationHandler: jest.fn(),
  setNotificationChannelAsync: jest.fn(() => Promise.resolve()),
  deleteNotificationChannelAsync: jest.fn(() => Promise.resolve()),
  getPermissionsAsync: jest.fn(() => Promise.resolve(permission)),
  getAllScheduledNotificationsAsync: jest.fn(() => Promise.resolve([...booked])),
  cancelScheduledNotificationAsync: jest.fn((id: string) => {
    const index = booked.findIndex((b) => b.identifier === id);
    if (index >= 0) booked.splice(index, 1);
    return Promise.resolve();
  }),
  scheduleNotificationAsync: jest.fn(
    ({ identifier: given, content, trigger }: { identifier?: string; content: Booked['content']; trigger: { date: Date } }) => {
    const identifier = given ?? `id-${booked.length}-${Math.random()}`;
    const index = booked.findIndex((b) => b.identifier === identifier);
    if (index >= 0) booked.splice(index, 1);
    booked.push({ identifier, content, date: trigger.date });
    return Promise.resolve(identifier);
  }
  ),
  AndroidImportance: { DEFAULT: 3 },
  SchedulableTriggerInputTypes: { DATE: 'date' },
}));

import { DEFAULT_REMINDER_PREFS, planReminders, reminderMoment } from '../../domain/reminders';
import { useCycleStore } from '../cycleStore';
import { usePrefsStore } from '../prefsStore';
import { rescheduleReminders } from '../reminderScheduler';
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

let os = 'android';
Object.defineProperty(Platform, 'OS', { get: () => os });

const ALL_ON = { stormComing: true, stormLate: true, stormStillLogged: true, journal: true };

function setUp({ startedDaysAgo = 10 } = {}) {
  const start = new Date(2026, 9, 11 - startedDaysAgo);
  const iso = `${start.getFullYear()}-${String(start.getMonth() + 1).padStart(2, '0')}-${String(start.getDate()).padStart(2, '0')}`;
  useCycleStore.setState({
    settings: { averageCycleLength: 28, averagePeriodLength: 5 },
    currentCycle: { periodStartDate: iso, periodEndDate: undefined },
    history: [],
  });
  usePrefsStore.setState({ reminders: { ...DEFAULT_REMINDER_PREFS, enabled: ALL_ON, journalSince: '2026-10-01' } });
}

describe('rescheduleReminders', () => {
  beforeEach(() => {
    booked.length = 0;
    permission.granted = true;
    jest.useFakeTimers({ doNotFake: ['nextTick', 'setImmediate'] });
    jest.setSystemTime(new Date(2026, 9, 11, 12, 0));
    setUp();
  });
  afterEach(() => jest.useRealTimers());

  it('books the planned reminders, all in the future', async () => {
    await rescheduleReminders();
    expect(booked.length).toBeGreaterThan(0);
    for (const reminder of booked) expect(reminder.date!.getTime()).toBeGreaterThan(Date.now());
  });

  it('replaces what was booked before, but leaves the dev test reminders alone', async () => {
    booked.push({ identifier: 'old', content: { title: 'old', body: '', data: { kind: 'journal' } } });
    booked.push({ identifier: 'test', content: { title: 'test', body: '', data: { kind: 'journal', test: true } } });
    await rescheduleReminders();
    const ids = booked.map((b) => b.identifier);
    expect(ids).not.toContain('old');
    expect(ids).toContain('test');
  });

  // Storm reminders never came on a Xiaomi (2026-12-19): each opening cancelled every reminder,
  // including one past its time that Android hadn't delivered yet.
  it('leaves booked reminders alone when nothing changed', async () => {
    await rescheduleReminders();
    const first = booked.map((b) => b.identifier);
    (Notifications.cancelScheduledNotificationAsync as jest.Mock).mockClear();
    (Notifications.scheduleNotificationAsync as jest.Mock).mockClear();
    await rescheduleReminders();
    expect(booked.map((b) => b.identifier)).toEqual(first);
    expect(Notifications.cancelScheduledNotificationAsync).not.toHaveBeenCalled();
    expect(Notifications.scheduleNotificationAsync).not.toHaveBeenCalled();
  });

  it('keeps a reminder past its time that Android has not delivered yet', async () => {
    await rescheduleReminders();
    const firstMoment = Math.min(...booked.map((b) => b.date!.getTime()));
    const due = booked.find((b) => b.date!.getTime() === firstMoment)!;
    // Opened again ten minutes after it was due, still waiting in Android's queue.
    jest.setSystemTime(firstMoment + 10 * 60 * 1000);
    await rescheduleReminders();
    expect(booked.map((b) => b.identifier)).toContain(due.identifier);
  });

  it('books nothing without permission (after clearing the old ones)', async () => {
    booked.push({ identifier: 'old', content: { title: 'old', body: '', data: { kind: 'journal' } } });
    permission.granted = false;
    await rescheduleReminders();
    expect(booked).toEqual([]);
  });

  it('books nothing with every reminder off', async () => {
    usePrefsStore.setState({ reminders: DEFAULT_REMINDER_PREFS });
    await rescheduleReminders();
    expect(booked).toEqual([]);
  });

  it("skips today's moment once it has passed", async () => {
    // Late in the evening, today's journal nudge has gone by.
    jest.setSystemTime(new Date(2026, 9, 11, 23, 59));
    const { settings, currentCycle, history } = useCycleStore.getState();
    const planned = planReminders({
      settings: settings!,
      currentCycle: currentCycle!,
      history,
      journalDates: [],
      prefs: usePrefsStore.getState().reminders,
      todayISO: '2026-10-11',
    });
    const passed = planned.filter((r) => reminderMoment(r).getTime() <= Date.now());
    expect(passed.length).toBeGreaterThan(0);

    await rescheduleReminders();
    expect(booked).toHaveLength(planned.length - passed.length);
    for (const reminder of booked) expect(reminder.date!.getTime()).toBeGreaterThan(Date.now());
  });
});

// TEST_FINDINGS E13: reminders came silent (no sound, no vibration).
describe('reminder sound', () => {
  it('plays the phone’s usual sound and vibration, even with Orage open', async () => {
    const handler = (Notifications.setNotificationHandler as jest.Mock).mock.calls[0][0];
    expect(await handler.handleNotification()).toMatchObject({ shouldShowBanner: true, shouldPlaySound: true });
  });

  it('leaves the sound to the phone (no sound or vibration set on a reminder)', async () => {
    await rescheduleReminders();
    expect(booked.length).toBeGreaterThan(0);
    for (const { content } of booked) {
      expect(content).not.toHaveProperty('sound');
      expect(content).not.toHaveProperty('vibrate');
    }
  });

  // TEST_FINDINGS E18: the first channel was made without vibration, which Android never changes.
  it('books every reminder on a channel that vibrates, and deletes the old silent one', async () => {
    await rescheduleReminders();
    expect(Notifications.setNotificationChannelAsync).toHaveBeenCalledWith(
      'reminders-v2',
      expect.objectContaining({ name: 'Reminders', enableVibrate: true })
    );
    expect(Notifications.deleteNotificationChannelAsync).toHaveBeenCalledWith('reminders');
    const scheduled = (Notifications.scheduleNotificationAsync as jest.Mock).mock.calls;
    expect(scheduled.length).toBeGreaterThan(0);
    for (const [{ trigger }] of scheduled) expect(trigger.channelId).toBe('reminders-v2');
  });

  // Channels are Android's only; on iOS the calls only logged a warning.
  it('books the reminders on iOS without touching Android channels', async () => {
    os = 'ios';
    try {
      (Notifications.setNotificationChannelAsync as jest.Mock).mockClear();
      (Notifications.deleteNotificationChannelAsync as jest.Mock).mockClear();
      await rescheduleReminders();
      expect(booked.length).toBeGreaterThan(0);
      expect(Notifications.setNotificationChannelAsync).not.toHaveBeenCalled();
      expect(Notifications.deleteNotificationChannelAsync).not.toHaveBeenCalled();
    } finally {
      os = 'android';
    }
  });
});
