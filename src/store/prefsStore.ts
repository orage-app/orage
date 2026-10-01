import { create } from 'zustand';
import { DEFAULT_REMINDER_PREFS, JournalFrequency, ReminderKind, ReminderPrefs, ReminderTime } from '../domain/reminders';
import { getJSON, removeKey, setJSON } from './storage';

const FORECAST_VIEW_KEY = 'forecastView';
const REMINDERS_KEY = 'reminders';

export type ForecastView = 'list' | 'calendar';

interface PrefsStore {
  forecastView: ForecastView; // the Forecast opens on the view last picked, the list at first
  setForecastView: (view: ForecastView) => void;
  reminders: ReminderPrefs;
  setReminderEnabled: (kind: ReminderKind, enabled: boolean, todayISO: string) => void;
  setJournalTime: (time: ReminderTime) => void;
  setJournalFrequency: (every: JournalFrequency, todayISO: string) => void;
  clearPrefs: () => void;
}

// Saved prefs over the defaults, so a reminder added later starts off.
function loadReminders(): ReminderPrefs {
  const saved = getJSON<Partial<ReminderPrefs>>(REMINDERS_KEY);
  return {
    ...DEFAULT_REMINDER_PREFS,
    ...saved,
    enabled: { ...DEFAULT_REMINDER_PREFS.enabled, ...saved?.enabled },
  };
}

export const usePrefsStore = create<PrefsStore>((set, get) => {
  const saveReminders = (reminders: ReminderPrefs) => {
    setJSON(REMINDERS_KEY, reminders);
    set({ reminders });
  };

  return {
    forecastView: getJSON<ForecastView>(FORECAST_VIEW_KEY) ?? 'list',
    reminders: loadReminders(),

    setForecastView: (forecastView) => {
      setJSON(FORECAST_VIEW_KEY, forecastView);
      set({ forecastView });
    },

    // The journal nudge counts its days from the day it was switched on or its frequency changed
    // (or the last page).
    setReminderEnabled: (kind, enabled, todayISO) => {
      const current = get().reminders;
      saveReminders({
        ...current,
        enabled: { ...current.enabled, [kind]: enabled },
        journalSince: kind === 'journal' && enabled ? todayISO : current.journalSince,
      });
    },

    setJournalTime: (journalTime) => {
      saveReminders({ ...get().reminders, journalTime });
    },

    setJournalFrequency: (journalEvery, todayISO) => {
      saveReminders({ ...get().reminders, journalEvery, journalSince: todayISO });
    },

    clearPrefs: () => {
      removeKey(FORECAST_VIEW_KEY);
      removeKey(REMINDERS_KEY);
      set({ forecastView: 'list', reminders: DEFAULT_REMINDER_PREFS });
    },
  };
});
