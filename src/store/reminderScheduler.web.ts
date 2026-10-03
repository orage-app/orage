// Web has no local notifications: nothing is scheduled.
import type { ReminderKind } from '../domain/reminders';

export const remindersSupported = false;

export interface ReminderData {
  kind: ReminderKind;
  test?: boolean;
}

export async function rescheduleReminders(): Promise<void> {}

export async function sendTestReminders(): Promise<void> {}

export interface ScheduledReminder {
  id: string;
  title: string;
  at: Date | null;
}

export async function getScheduledReminders(): Promise<ScheduledReminder[]> {
  return [];
}

export function useReminderTap(_onTap: (kind: ReminderKind) => void, _ready: boolean): void {}
