import { create } from 'zustand';
import {
  DEFAULT_REMINDER_PREFS,
  JournalFrequency,
  NO_REMINDERS_OFFERED,
  ReminderKind,
  ReminderOffer,
  ReminderPrefs,
  RemindersOffered,
  ReminderTime,
  withJournalFrequency,
  withOfferTurnedOn,
  withReminderEnabled,
} from '../domain/reminders';
import { ExportPrefs, FORECAST_VIEWS, ForecastView } from '../domain/settings';
import { checkOneOf, checkReminderPrefs, checkRemindersOffered } from '../domain/dataValidation';
import { getCheckedJSON, removeKey, setJSON } from './storage';
import { LANGUAGE_PREFS, LanguagePref } from '../i18n';

const FORECAST_VIEW_KEY = 'forecastView';
const REMINDERS_KEY = 'reminders';
const REMINDERS_OFFERED_KEY = 'remindersOffered';
const LANGUAGE_KEY = 'language';

export type { ForecastView };

interface PrefsStore {
  forecastView: ForecastView; // the Forecast opens on the view last picked, the list at first
  setForecastView: (view: ForecastView) => void;
  language: LanguagePref; // Settings' Language: « Automatic » (the phone's) until one is picked
  setLanguage: (language: LanguagePref) => void;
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
    language: getCheckedJSON(LANGUAGE_KEY, (saved) => checkOneOf(saved, LANGUAGE_PREFS)) ?? 'auto',
    reminders: loadReminders(),
    journalOfferDue: false,
    remindersOffered: getCheckedJSON(REMINDERS_OFFERED_KEY, checkRemindersOffered) ?? NO_REMINDERS_OFFERED,

    setForecastView: (forecastView) => {
      setJSON(FORECAST_VIEW_KEY, forecastView);
      set({ forecastView });
    },

    setLanguage: (language) => {
      setJSON(LANGUAGE_KEY, language);
      set({ language });
    },

    setReminderEnabled: (kind, enabled, todayISO) => {
      saveReminders(withReminderEnabled(get().reminders, kind, enabled, todayISO));
    },

    setJournalTime: (journalTime) => {
      saveReminders({ ...get().reminders, journalTime });
    },

    setJournalFrequency: (journalEvery, todayISO) => {
      saveReminders(withJournalFrequency(get().reminders, journalEvery, todayISO));
    },

    answerReminderOffer: (offer, turnOn, todayISO) => {
      if (turnOn) saveReminders(withOfferTurnedOn(get().reminders, offer, todayISO));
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
      if (prefs.language) setJSON(LANGUAGE_KEY, prefs.language);
      set({ ...prefs, language: prefs.language ?? 'auto' });
    },

    clearPrefs: () => {
      removeKey(FORECAST_VIEW_KEY);
      removeKey(REMINDERS_KEY);
      removeKey(REMINDERS_OFFERED_KEY);
      removeKey(LANGUAGE_KEY);
      set({ forecastView: 'list', reminders: DEFAULT_REMINDER_PREFS, remindersOffered: NO_REMINDERS_OFFERED, language: 'auto' });
    },
  };
});
