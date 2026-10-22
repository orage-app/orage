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
import { formatMonthDay, formatMonthDayYear, parseISODate, toLocalISODate } from './dateMath';
import { isWrittenPage } from './journal';
import { ExportPrefs, FORECAST_VIEWS } from './settings';
import { CurrentCycle, CycleRecord, CycleSettings } from './types';
import { LANGUAGE_PREFS, t } from '../i18n';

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
  get damaged() {
    return t('backup.problem.damaged');
  },
  get newer() {
    return t('backup.problem.newer');
  },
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
  const language = saved.language === undefined ? undefined : whole(checkOneOf(saved.language, LANGUAGE_PREFS));
  if (!reminders || !remindersOffered || !forecastView || (saved.language !== undefined && !language)) return undefined;
  return { reminders, remindersOffered, forecastView, ...(language && { language }) };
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

// What the file holds, for the confirm sheet: "12 storms and 40 journal pages, saved Oct 3"
// (the year added when it isn't this one). Pages left to rest aren't counted.
export function describeBackup(backup: Backup, todayISO: string): string {
  const storms = t('backup.storms', { count: backup.history.length + 1 });
  const written = Object.values(backup.logsByDate).filter(isWrittenPage).length;
  const pages = written === 0 ? t('backup.noPages') : t('backup.pages', { count: written });
  const day = toLocalISODate(new Date(backup.exportedAt));
  const sameYear = parseISODate(day).getUTCFullYear() === parseISODate(todayISO).getUTCFullYear();
  const date = sameYear ? formatMonthDay(day) : formatMonthDayYear(day);
  return t('backup.summary', { storms, pages, date });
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
      title: t('backup.problem.title'),
      body: BACKUP_PROBLEM_COPY[offer.problem],
      confirm: t('backup.chooseAnother'),
      dismiss: t('common.close'),
    };
  }
  const summary = t('common.sentence', { text: describeBackup(offer.backup, todayISO) });
  return replacing
    ? {
        title: t('backup.confirm.title'),
        body: t('backup.confirm.replacing', { summary }),
        confirm: t('backup.replaceData'),
        dismiss: t('backup.keepData'),
      }
    : { title: t('backup.confirm.title'), body: summary, confirm: t('backup.restoreData'), dismiss: t('common.cancel') };
}

// Whether the backup switches a reminder on, so the phone's permission is asked for after restoring.
export function backupHasReminders(backup: Backup): boolean {
  return !!backup.prefs && Object.values(backup.prefs.reminders.enabled).some(Boolean);
}
