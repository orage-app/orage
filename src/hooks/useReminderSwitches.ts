import { useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';
import { ReminderKind } from '../domain/reminders';
import {
  getNotificationPermission,
  NotificationPermission,
  openNotificationSettings,
  requestNotificationPermission,
} from '../store/notifications';
import { usePrefsStore } from '../store/prefsStore';

export interface ReminderSwitches {
  isOn: (kind: ReminderKind) => boolean;
  switchReminder: (kind: ReminderKind, on: boolean) => void;
  showBlocked: boolean; // Settings shows the "Notifications are off" card
  openSettings: () => void;
}

// Settings' reminder switches. Switching one on asks the phone while Android still allows the
// prompt; once Orage is blocked (refused twice, or "don't ask again"), only the phone's settings
// can allow it, so the switch opens them, and back with notifications allowed, that switch comes
// on (TEST_FINDINGS P8). While the phone blocks notifications every switch shows off, but the
// choices are kept: allowed again, the switches that were on come back on.
export function useReminderSwitches(todayISO: string): ReminderSwitches {
  const enabled = usePrefsStore((s) => s.reminders.enabled);
  const setReminderEnabled = usePrefsStore((s) => s.setReminderEnabled);
  const [permission, setPermission] = useState<NotificationPermission | null>(null);
  const [refused, setRefused] = useState(false);
  const waiting = useRef<ReminderKind | null>(null); // switched on while blocked, sent to the phone's settings

  // Checked again on coming back to the app: notifications may have been allowed in the phone's settings.
  useEffect(() => {
    const refresh = async () => {
      const result = await getNotificationPermission();
      setPermission(result);
      const kind = waiting.current;
      waiting.current = null;
      if (kind && result === 'granted') setReminderEnabled(kind, true, todayISO);
    };
    refresh();
    const subscription = AppState.addEventListener('change', (state) => state === 'active' && refresh());
    return () => subscription.remove();
  }, [setReminderEnabled, todayISO]);

  const openSettings = () => {
    openNotificationSettings();
  };

  const switchReminder = async (kind: ReminderKind, on: boolean) => {
    if (!on) {
      setReminderEnabled(kind, false, todayISO);
      return;
    }
    if (permission === 'blocked') {
      setRefused(true);
      waiting.current = kind;
      openSettings();
      return;
    }
    const result = await requestNotificationPermission();
    setPermission(result);
    setRefused(result !== 'granted');
    if (result === 'granted') setReminderEnabled(kind, true, todayISO);
  };

  const blocked = permission !== null && permission !== 'granted';
  const anyOn = Object.values(enabled).some(Boolean);
  return {
    isOn: (kind) => enabled[kind] && !blocked,
    switchReminder,
    showBlocked: blocked && (anyOn || refused),
    openSettings,
  };
}
