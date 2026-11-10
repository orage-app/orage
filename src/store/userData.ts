import type { Backup } from '../domain/backup';
import { buildExport, getExportFileName } from '../domain/settings';
import { toLocalISODate } from '../domain/dateMath';
import { useCycleStore } from './cycleStore';
import { ExportOutcome, removeExportFiles, writeExport } from './exportData';
import { useLogStore } from './logStore';
import { usePrefsStore } from './prefsStore';
import { removeAllKeys } from './storage';

// Wipes everything Orage keeps on this device; the app returns to onboarding.
export function clearAllData(): void {
  useLogStore.getState().clearAllLogs();
  useCycleStore.getState().clearAll();
  usePrefsStore.getState().clearPrefs();
  removeAllKeys(); // also any set-aside unreadable copies
  removeExportFiles();
}

// Replaces everything Orage keeps with a checked backup (readBackup). Reminders rebook themselves
// (useReminderScheduling follows the stores).
export function restoreAllData(backup: Backup): void {
  removeAllKeys(); // also set-aside copies of the data being replaced
  useLogStore.getState().restore(backup.logsByDate, backup.lightRainDays);
  usePrefsStore.getState().restore(backup.prefs);
  const { settings, currentCycle, history } = backup;
  useCycleStore.getState().restore(settings, { currentCycle, history });
}

export function exportAllData(): Promise<ExportOutcome> {
  const { settings, currentCycle, history } = useCycleStore.getState();
  const { logsByDate, lightRainDays } = useLogStore.getState();
  const { reminders, remindersOffered, forecastView, language } = usePrefsStore.getState();
  const prefs = { reminders, remindersOffered, forecastView, language };
  const now = new Date();
  // Export lives past onboarding, where both always exist; cancelled rather than a crash if that
  // ever changes.
  if (!settings || !currentCycle) return Promise.resolve('cancelled');
  const data = buildExport({ settings, currentCycle, history, logsByDate, lightRainDays, prefs }, now.toISOString());
  return writeExport(data, getExportFileName(toLocalISODate(now)));
}
