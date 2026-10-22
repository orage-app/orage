// Web has no local notifications: Settings hides the Reminders section.
export const REMINDER_CHANNEL_ID = 'reminders-v2';
export const OLD_REMINDER_CHANNEL_IDS: string[] = [];

export type NotificationPermission = 'granted' | 'denied' | 'blocked';

export const notificationsSupported = false;

export async function ensureChannel(): Promise<void> {}

export async function getNotificationPermission(): Promise<NotificationPermission> {
  return 'blocked';
}

export async function requestNotificationPermission(): Promise<NotificationPermission> {
  return 'blocked';
}

export async function openNotificationSettings(): Promise<void> {}
