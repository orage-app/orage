import * as Notifications from 'expo-notifications';
import { Linking, Platform } from 'react-native';
import { t } from '../i18n';

// Android never lets an app change a channel's sound or vibration once made: the first one
// ('reminders') was made without vibration, so reminders only buzzed on a phone set to vibrate
// (TEST_FINDINGS E18). A new id carries the vibration; the old channel is deleted.
export const REMINDER_CHANNEL_ID = 'reminders-v2';
export const OLD_REMINDER_CHANNEL_IDS = ['reminders'];

// 'blocked': refused for good, only the phone's settings can allow them now.
export type NotificationPermission = 'granted' | 'denied' | 'blocked';

export const notificationsSupported = true;

// Android 13+ asks only once a channel exists, so the channel is made first. Channels are
// Android's only: on iOS the calls do nothing but log "only supported on Android".
export async function ensureChannel(): Promise<void> {
  if (Platform.OS !== 'android') return;
  await Notifications.setNotificationChannelAsync(REMINDER_CHANNEL_ID, {
    name: t('settings.reminders'),
    importance: Notifications.AndroidImportance.DEFAULT,
    enableVibrate: true, // the phone's usual pattern
  });
  for (const id of OLD_REMINDER_CHANNEL_IDS) await Notifications.deleteNotificationChannelAsync(id);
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
