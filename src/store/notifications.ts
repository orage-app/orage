import * as Notifications from 'expo-notifications';
import { Linking } from 'react-native';

export const REMINDER_CHANNEL_ID = 'reminders';

// 'blocked': refused for good, only the phone's settings can allow them now.
export type NotificationPermission = 'granted' | 'denied' | 'blocked';

export const notificationsSupported = true;

// Android 13+ asks only once a channel exists, so the channel is made first.
export async function ensureChannel(): Promise<void> {
  await Notifications.setNotificationChannelAsync(REMINDER_CHANNEL_ID, {
    name: 'Reminders',
    importance: Notifications.AndroidImportance.DEFAULT,
  });
}

function toPermission({ granted, canAskAgain }: Notifications.NotificationPermissionsStatus): NotificationPermission {
  if (granted) return 'granted';
  return canAskAgain ? 'denied' : 'blocked';
}

export async function getNotificationPermission(): Promise<NotificationPermission> {
  return toPermission(await Notifications.getPermissionsAsync());
}

// Asks the phone for permission, unless it was already given or refused for good.
export async function requestNotificationPermission(): Promise<NotificationPermission> {
  await ensureChannel();
  const current = await Notifications.getPermissionsAsync();
  if (current.granted || !current.canAskAgain) return toPermission(current);
  return toPermission(await Notifications.requestPermissionsAsync());
}

export function openNotificationSettings(): Promise<void> {
  return Linking.openSettings();
}
