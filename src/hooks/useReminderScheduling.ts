import { useEffect } from 'react';
import type { Language } from '../i18n';
import { AppState } from 'react-native';
import { useCycleStore } from '../store/cycleStore';
import { useLogStore } from '../store/logStore';
import { usePrefsStore } from '../store/prefsStore';
import { remindersSupported, rescheduleReminders } from '../store/reminderScheduler';

// Quick changes in a row (a storm logged, then its day picked) reschedule once.
const SETTLE_MS = 500;

// Books the reminders again when the app opens or comes back (a new day may have started), and
// whenever the cycle, the journal pages, the reminder switches or the app's language change (a
// reminder booked earlier keeps the words of its day).
export function useReminderScheduling(language: Language): void {
  useEffect(() => {
    if (!remindersSupported) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const soon = () => {
      clearTimeout(timer);
      timer = setTimeout(rescheduleReminders, SETTLE_MS);
    };
    soon();

    const unsubscribes = [
      useCycleStore.subscribe((s, prev) => {
        if (s.settings !== prev.settings || s.currentCycle !== prev.currentCycle || s.history !== prev.history) soon();
      }),
      useLogStore.subscribe((s, prev) => s.logsByDate !== prev.logsByDate && soon()),
      usePrefsStore.subscribe((s, prev) => s.reminders !== prev.reminders && soon()),
    ];
    const appState = AppState.addEventListener('change', (state) => state === 'active' && soon());

    return () => {
      clearTimeout(timer);
      unsubscribes.forEach((unsubscribe) => unsubscribe());
      appState.remove();
    };
  }, [language]);
}
