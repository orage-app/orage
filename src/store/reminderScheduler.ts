import { useEffect, useRef } from 'react';
import * as Notifications from 'expo-notifications';
import { addDays, formatWeekday, getTodayISO } from '../domain/dateMath';
import { getCycleStatus } from '../domain/cycleStatus';
import { getStatusPhase } from '../domain/forecast';
import {
  getBookingChanges,
  getJournalReminderText,
  planReminders,
  REMINDER_COPY,
  ReminderKind,
  reminderMoment,
} from '../domain/reminders';
import { useCycleStore } from './cycleStore';
import { useLogStore } from './logStore';
import { ensureChannel, REMINDER_CHANNEL_ID } from './notifications';
import { usePrefsStore } from './prefsStore';

export const remindersSupported = true;

// A reminder arriving while Orage's process is alive (open, or just sent to the background)
// still shows, with the phone's usual sound and vibration. Android applies this to any
// notification posted while the app's JS runs, so false here made every reminder silent
// (TEST_FINDINGS E13).
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

export interface ReminderData {
  kind: ReminderKind;
  test?: boolean; // sent from the dev rows; rescheduling leaves it alone
}

function schedule(content: { title: string; body: string; kind: ReminderKind }, date: Date, test = false, identifier?: string) {
  return Notifications.scheduleNotificationAsync({
    ...(identifier && { identifier }),
    content: { title: content.title, body: content.body, data: { kind: content.kind, test } satisfies ReminderData },
    trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date, channelId: REMINDER_CHANNEL_ID },
  });
}

// Brings what's booked in line with the plan, leaving alone what's already booked as planned
// (getBookingChanges), and the dev test reminders.
async function replaceScheduled(): Promise<void> {
  const booked = (await Notifications.getAllScheduledNotificationsAsync())
    .filter((request) => !(request.content.data as Partial<ReminderData> | undefined)?.test)
    .map((request) => ({ id: request.identifier, title: request.content.title ?? '', body: request.content.body ?? '' }));

  const { settings, currentCycle, history } = useCycleStore.getState();
  const canBook = !!settings && !!currentCycle && (await Notifications.getPermissionsAsync()).granted;
  const planned = canBook
    ? planReminders({
        settings,
        currentCycle,
        history,
        journalDates: Object.keys(useLogStore.getState().logsByDate),
        prefs: usePrefsStore.getState().reminders,
        todayISO: getTodayISO(),
      })
    : [];

  const { cancel, book } = getBookingChanges(booked, planned, Date.now());
  for (const id of cancel) await Notifications.cancelScheduledNotificationAsync(id);
  if (book.length === 0) return;
  await ensureChannel();
  for (const reminder of book) await schedule(reminder, reminderMoment(reminder), false, reminder.id);
}

// Calls run one after the other, so two quick changes can't interleave their cancel and schedule.
let queue: Promise<void> = Promise.resolve();

// Cancels every scheduled reminder (test ones aside) and books the next ones from the current cycle, journal and
// switches. Android can't work out the forecast in the background, so this runs whenever the app
// opens or any of these change.
export function rescheduleReminders(): Promise<void> {
  queue = queue.then(replaceScheduled).catch((error) => console.warn('Reminders could not be scheduled', error));
  return queue;
}

// Dev builds: every reminder, a few seconds apart, with today's season for the journal one.
export async function sendTestReminders(): Promise<void> {
  await ensureChannel();
  const { settings, currentCycle, history } = useCycleStore.getState();
  const todayISO = getTodayISO();
  const phase = settings && currentCycle ? getStatusPhase(getCycleStatus(settings, currentCycle, history, todayISO)) : 'luteal';
  const samples = [
    { kind: 'stormComing' as const, ...REMINDER_COPY.stormComing.twoDaysBefore(formatWeekday(addDays(todayISO, 2))) },
    { kind: 'stormComing' as const, ...REMINDER_COPY.stormComing.dayBefore },
    { kind: 'stormLate' as const, ...REMINDER_COPY.stormLate },
    { kind: 'stormStillLogged' as const, ...REMINDER_COPY.stormStillLogged(8) },
    { kind: 'journal' as const, ...getJournalReminderText(phase, todayISO) },
  ];
  for (const [i, sample] of samples.entries()) {
    await schedule(sample, new Date(Date.now() + (i + 1) * 5000), true);
  }
}

export interface ScheduledReminder {
  id: string;
  title: string;
  at: Date | null;
}

// Dev builds: what's booked right now, soonest first.
export async function getScheduledReminders(): Promise<ScheduledReminder[]> {
  const scheduled = await Notifications.getAllScheduledNotificationsAsync();
  return scheduled
    .map((request) => {
      const trigger = request.trigger as { value?: number; date?: number } | null;
      const time = trigger?.value ?? trigger?.date;
      return { id: request.identifier, title: request.content.title ?? '', at: time ? new Date(time) : null };
    })
    .sort((a, b) => (a.at?.getTime() ?? 0) - (b.at?.getTime() ?? 0));
}

// Calls onTap with the reminder's kind when one is tapped (also the one that opened the app),
// once navigation is ready.
export function useReminderTap(onTap: (kind: ReminderKind) => void, ready: boolean): void {
  const response = Notifications.useLastNotificationResponse();
  const latestOnTap = useRef(onTap);
  latestOnTap.current = onTap;

  useEffect(() => {
    if (!ready || !response || response.actionIdentifier !== Notifications.DEFAULT_ACTION_IDENTIFIER) return;
    const kind = (response.notification.request.content.data as Partial<ReminderData> | undefined)?.kind;
    Notifications.clearLastNotificationResponse();
    if (kind) latestOnTap.current(kind);
  }, [response, ready]);
}
