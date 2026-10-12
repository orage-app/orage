import { create } from 'zustand';
import {
  DEFAULT_REMINDER_PREFS,
  JournalFrequency,
  NO_REMINDERS_OFFERED,
  REMINDER_OFFER_KINDS,
  ReminderKind,
  ReminderOffer,
  ReminderPrefs,
  RemindersOffered,
  ReminderTime,
} from '../domain/reminders';
import { ExportPrefs, FORECAST_VIEWS, ForecastView } from '../domain/settings';
import { checkOneOf, checkReminderPrefs, checkRemindersOffered } from '../domain/dataValidation';
import { getCheckedJSON, removeKey, setJSON } from './storage';

const FORECAST_VIEW_KEY = 'forecastView';
const REMINDERS_KEY = 'reminders';
const REMINDERS_OFFERED_KEY = 'remindersOffered';

export type { ForecastView };

interface PrefsStore {
  forecastView: ForecastView; // the Forecast opens on the view last picked, the list at first
  setForecastView: (view: ForecastView) => void;
  reminders: ReminderPrefs;
  setReminderEnabled: (kind: ReminderKind, enabled: boolean, todayISO: string) => void;
  setJournalTime: (time: ReminderTime) => void;
  setJournalFrequency: (every: JournalFrequency, todayISO: string) => void;
  remindersOffered: RemindersOffered; // offers answered (Turn on or Not now), never shown again
  answerReminderOffer: (offer: ReminderOffer, turnOn: boolean, todayISO: string) => void;
  journalOfferDue: boolean; // a written page was just saved: offer the nudge once the journal closes (not saved)
  setJournalOfferDue: (due: boolean) => void;
  clearPrefs: () => void;
  restore: (prefs: ExportPrefs | undefined) => void; // replaces everything (a backup); none: the defaults
}

// Saved prefs over the defaults (checked: a field the app doesn't know falls back to its
// default), so a reminder added later starts off.
function loadReminders(): ReminderPrefs {
  return getCheckedJSON(REMINDERS_KEY, checkReminderPrefs) ?? DEFAULT_REMINDER_PREFS;
}

export const usePrefsStore = create<PrefsStore>((set, get) => {
  const saveReminders = (reminders: ReminderPrefs) => {
    setJSON(REMINDERS_KEY, reminders);
    set({ reminders });
  };

  return {
    forecastView: getCheckedJSON(FORECAST_VIEW_KEY, (saved) => checkOneOf(saved, FORECAST_VIEWS)) ?? 'list',
    reminders: loadReminders(),
    journalOfferDue: false,
    remindersOffered: getCheckedJSON(REMINDERS_OFFERED_KEY, checkRemindersOffered) ?? NO_REMINDERS_OFFERED,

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

    // Turn on switches on the offer's whole group, the journal counting its days from today.
    answerReminderOffer: (offer, turnOn, todayISO) => {
      if (turnOn) {
        const current = get().reminders;
        const enabled = { ...current.enabled };
        REMINDER_OFFER_KINDS[offer].forEach((kind) => (enabled[kind] = true));
        saveReminders({ ...current, enabled, journalSince: offer === 'journal' ? todayISO : current.journalSince });
      }
      const remindersOffered = { ...get().remindersOffered, [offer]: true };
      setJSON(REMINDERS_OFFERED_KEY, remindersOffered);
      set({ remindersOffered });
    },

    setJournalOfferDue: (journalOfferDue) => set({ journalOfferDue }),

    restore: (prefs) => {
      get().clearPrefs();
      if (!prefs) return;
      setJSON(FORECAST_VIEW_KEY, prefs.forecastView);
      setJSON(REMINDERS_KEY, prefs.reminders);
      setJSON(REMINDERS_OFFERED_KEY, prefs.remindersOffered);
      set(prefs);
    },

    clearPrefs: () => {
      removeKey(FORECAST_VIEW_KEY);
      removeKey(REMINDERS_KEY);
      removeKey(REMINDERS_OFFERED_KEY);
      set({ forecastView: 'list', reminders: DEFAULT_REMINDER_PREFS, remindersOffered: NO_REMINDERS_OFFERED });
    },
  };
});
