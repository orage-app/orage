import {
  checkCycleLog,
  checkJournal,
  checkLightRainDays,
  checkOneOf,
  checkReminderPrefs,
  checkRemindersOffered,
  checkSettings,
  Checked,
  DayLogsByDate,
} from './dataValidation';
import { formatMonthDay, parseISODate, toLocalISODate } from './dateMath';
import { isWrittenPage } from './journal';
import { ExportPrefs, FORECAST_VIEWS } from './settings';
import { CurrentCycle, CycleRecord, CycleSettings } from './types';

// Reading an export file back (docs/features/export-import.md): the whole file is checked before
// anything is written, with the same checks as the saved data at launch, and refused if any part
// of it can't be used. What comes back is in today's shape (old skies and storm logs repaired).

export const BACKUP_FORMAT_VERSION = 1;

export interface Backup {
  exportedAt: string;
  settings: CycleSettings;
  currentCycle: CurrentCycle;
  history: CycleRecord[];
  logsByDate: DayLogsByDate;
  lightRainDays: string[];
  prefs?: ExportPrefs; // missing from files exported before it was added
}

export type BackupProblem = 'damaged' | 'newer';

export type BackupRead = { ok: true; backup: Backup } | { ok: false; problem: BackupProblem };

export const BACKUP_PROBLEM_COPY: Record<BackupProblem, string> = {
  damaged: 'This file isn’t an Orage backup, or it’s damaged.',
  newer: 'This backup comes from a newer Orage. Update the app first.',
};

type Fields = Record<string, unknown>;

function isObject(value: unknown): value is Fields {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

// The checked value, or undefined when any of it had to be dropped.
function whole<T>({ value, dropped }: Checked<T>): T | undefined {
  return dropped ? undefined : value;
}

function readPrefs(saved: unknown): ExportPrefs | undefined {
  if (!isObject(saved)) return undefined;
  const reminders = whole(checkReminderPrefs(saved.reminders));
  const remindersOffered = whole(checkRemindersOffered(saved.remindersOffered));
  const forecastView = whole(checkOneOf(saved.forecastView, FORECAST_VIEWS));
  return reminders && remindersOffered && forecastView ? { reminders, remindersOffered, forecastView } : undefined;
}

export function readBackup(text: string): BackupRead {
  const damaged: BackupRead = { ok: false, problem: 'damaged' };
  let file: unknown;
  try {
    file = JSON.parse(text);
  } catch {
    return damaged;
  }
  if (!isObject(file) || file.app !== 'orage' || !Number.isInteger(file.formatVersion)) return damaged;
  if ((file.formatVersion as number) > BACKUP_FORMAT_VERSION) return { ok: false, problem: 'newer' };
  if (file.formatVersion !== BACKUP_FORMAT_VERSION) return damaged;

  const { exportedAt } = file;
  if (typeof exportedAt !== 'string' || Number.isNaN(Date.parse(exportedAt))) return damaged;
  const settings = whole(checkSettings(file.settings));
  const cycleLog = whole(checkCycleLog(file.currentCycle, file.history));
  const logsByDate = whole(checkJournal(file.journal));
  const lightRainDays = file.lightRainDays === undefined ? [] : whole(checkLightRainDays(file.lightRainDays));
  const prefs = file.prefs === undefined ? undefined : readPrefs(file.prefs);
  if (!settings || !cycleLog || !logsByDate || !lightRainDays || (file.prefs !== undefined && !prefs)) return damaged;

  return {
    ok: true,
    backup: { exportedAt, settings, ...cycleLog, logsByDate, lightRainDays, ...(prefs && { prefs }) },
  };
}

function count(n: number, one: string, many: string): string {
  return `${n} ${n === 1 ? one : many}`;
}

// What the file holds, for the confirm sheet: "12 storms and 40 journal pages, saved Oct 3"
// (the year added when it isn't this one). Pages left to rest aren't counted.
export function describeBackup(backup: Backup, todayISO: string): string {
  const storms = count(backup.history.length + 1, 'storm', 'storms');
  const written = Object.values(backup.logsByDate).filter(isWrittenPage).length;
  const pages = written === 0 ? 'no journal pages' : count(written, 'journal page', 'journal pages');
  const day = toLocalISODate(new Date(backup.exportedAt));
  const year = parseISODate(day).getUTCFullYear();
  const date = year === parseISODate(todayISO).getUTCFullYear() ? formatMonthDay(day) : `${formatMonthDay(day)}, ${year}`;
  return `${storms} and ${pages}, saved ${date}`;
}

// What the restore sheet shows after a file is picked: the backup to confirm, or why it can't be used.
export type RestoreOffer = { kind: 'confirm'; backup: Backup } | { kind: 'problem'; problem: BackupProblem };

export interface RestoreCopy {
  title: string;
  body: string;
  confirm: string; // restores, or picks another file
  dismiss: string;
}

// `replacing`: Orage already holds data on this phone (Settings), none at onboarding.
export function getRestoreCopy(offer: RestoreOffer, replacing: boolean, todayISO: string): RestoreCopy {
  if (offer.kind === 'problem') {
    return {
      title: 'This file can’t be restored',
      body: BACKUP_PROBLEM_COPY[offer.problem],
      confirm: 'Choose another file',
      dismiss: 'Close',
    };
  }
  const summary = `${describeBackup(offer.backup, todayISO)}.`;
  return replacing
    ? {
        title: 'Restore this backup?',
        body: `${summary} It replaces everything Orage holds on this phone now. This can’t be undone.`,
        confirm: 'Replace my data',
        dismiss: 'Keep my data',
      }
    : { title: 'Restore this backup?', body: summary, confirm: 'Restore my data', dismiss: 'Cancel' };
}

// Whether the backup switches a reminder on, so the phone's permission is asked for after restoring.
export function backupHasReminders(backup: Backup): boolean {
  return !!backup.prefs && Object.values(backup.prefs.reminders.enabled).some(Boolean);
}
