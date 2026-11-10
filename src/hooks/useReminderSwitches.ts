import { useRef } from 'react';
import { ReminderKind } from '../domain/reminders';
import { usePrefsStore } from '../store/prefsStore';
import { useNotificationPermission } from './useNotificationPermission';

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
// choices are kept: allowed again, the switches that were on come back on. A switch sent to the
// phone's settings waits for that allowance however long it takes — a quick look at Orage on the
// way doesn't cancel it; taking the switch back off does (pain test MIN-7).
export function useReminderSwitches(todayISO: string): ReminderSwitches {
  const enabled = usePrefsStore((s) => s.reminders.enabled);
  const setReminderEnabled = usePrefsStore((s) => s.setReminderEnabled);
  const waiting = useRef<ReminderKind | null>(null); // switched on while blocked, sent to the phone's settings

  const ask = useNotificationPermission(() => {
    const kind = waiting.current;
    if (!kind) return;
    waiting.current = null;
    setReminderEnabled(kind, true, todayISO);
  });

  const switchReminder = async (kind: ReminderKind, on: boolean) => {
    if (!on) {
      if (waiting.current === kind) waiting.current = null; // she took it back (MIN-7)
      setReminderEnabled(kind, false, todayISO);
      return;
    }
    if (ask.permission === 'blocked') {
      ask.markRefused();
      waiting.current = kind;
      ask.openSettings();
      return;
    }
    const result = await ask.ask();
    if (result === 'granted') setReminderEnabled(kind, true, todayISO);
  };

  const blocked = ask.permission !== null && ask.permission !== 'granted';
  const anyOn = Object.values(enabled).some(Boolean);
  return {
    isOn: (kind) => enabled[kind] && !blocked,
    switchReminder,
    showBlocked: blocked && (anyOn || ask.refused),
    openSettings: ask.openSettings,
  };
}
