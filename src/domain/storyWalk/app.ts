// The whole app as the story tests see it (tests only, never imported by the app): what Orage
// keeps, and every action a person can take on a screen, through the same domain functions and
// bounds the screens use (docs/features/story-tests.md §5). An action the screens wouldn't offer
// throws (a bug in the walker); one they offer but the rules refuse comes back as `refused`
// (promise A2: nothing offered is ever refused).
import { Backup, readBackup } from '../backup';
import { getCycleStatus } from '../cycleStatus';
import { getAnswerPrior, getEffectiveAverages, getPeriodLengths } from '../cycleStats';
import {
  checkCycleLog,
  checkDayLogs,
  checkLightRainDays,
  checkOneOf,
  checkReminderPrefs,
  checkRemindersOffered,
  checkSettings,
  DayLogsByDate,
  FALLBACK_SETTINGS,
} from '../dataValidation';
import { addDays } from '../dateMath';
import {
  buildDayLog,
  buildSkippedLog,
  canEditPage,
  canOpenJournal,
  getMoodChoices,
  getSkyChoices,
  MAX_MOODS,
  withSavedSky,
} from '../journal';
import { getMissedLogQuestion, MissedLogQuestion } from '../missedLog';
import {
  APPROX_START_OPTIONS,
  getOnboardingCycle,
  getOnboardingSettings,
  getOnboardingStartBounds,
} from '../onboarding';
import {
  DEFAULT_REMINDER_PREFS,
  JournalFrequency,
  NO_REMINDERS_OFFERED,
  ReminderKind,
  ReminderOffer,
  shiftJournalTime,
  shouldOfferReminders,
  withJournalFrequency,
  withOfferTurnedOn,
  withReminderEnabled,
} from '../reminders';
import {
  buildExport,
  clampLength,
  ExportPrefs,
  FORECAST_VIEWS,
  getEditableLengths,
  LengthKind,
  stepLength,
  withLength,
} from '../settings';
import { getDayPainting } from '../skies';
import {
  addStorm,
  canSaveStorm,
  CycleLog,
  deleteStorm,
  editStorm,
  followPhoneDay,
  getUpdateTarget,
  isInBounds,
  StormResult,
} from '../stormLog';
import { CycleSettings } from '../types';

export interface AppState {
  todayISO: string; // the phone's day
  settings: CycleSettings | null; // null: onboarding (or Welcome's restore) is next
  log: CycleLog | null;
  logsByDate: DayLogsByDate; // journal pages
  lightRainDays: string[];
  prefs: ExportPrefs;
  files: string[]; // backups the person exported, kept outside the app (they survive Delete my data)
}

export interface Step {
  state: AppState;
  refused?: string; // the screen offered it, the rules refused it
}

const DEFAULT_PREFS: ExportPrefs = {
  reminders: DEFAULT_REMINDER_PREFS,
  remindersOffered: NO_REMINDERS_OFFERED,
  forecastView: 'list',
};

export function freshApp(todayISO: string): AppState {
  return { todayISO, settings: null, log: null, logsByDate: {}, lightRainDays: [], prefs: DEFAULT_PREFS, files: [] };
}

function notOffered(what: string): never {
  throw new Error(`not offered on screen: ${what}`);
}

// The app once onboarded; actions past onboarding need it.
export interface Onboarded extends AppState {
  settings: CycleSettings;
  log: CycleLog;
}

export function isOnboarded(state: AppState): state is Onboarded {
  return state.settings !== null && state.log !== null;
}

function onboarded(state: AppState): Onboarded {
  if (!isOnboarded(state)) notOffered('the app before onboarding');
  return state;
}

// ---- Onboarding ----

export type OnboardingStart =
  | { kind: 'calendar'; start: string; end?: string } // end undefined: "Not ended yet"
  | { kind: 'rough'; daysAgo: (typeof APPROX_START_OPTIONS)[number]['daysAgo'] };

export interface OnboardingAnswers {
  start: OnboardingStart;
  stormLength: number;
  cycleLength: number;
  cycleVaries: boolean;
}

export function onboard(state: AppState, answers: OnboardingAnswers): Step {
  if (state.settings !== null) notOffered('onboarding once onboarded');
  const { todayISO } = state;
  const { start, stormLength, cycleLength, cycleVaries } = answers;
  if (clampLength('storm', stormLength) !== stormLength || clampLength('cycle', cycleLength) !== cycleLength) {
    notOffered(`lengths ${stormLength} / ${cycleLength}`);
  }
  let startISO: string;
  if (start.kind === 'calendar') {
    startISO = start.start;
    if (!isInBounds(startISO, getOnboardingStartBounds(todayISO))) notOffered(`onboarding start ${startISO}`);
    if (start.end !== undefined && !isInBounds(start.end, { min: startISO, max: todayISO })) {
      notOffered(`onboarding end ${start.end}`);
    }
  } else {
    if (!APPROX_START_OPTIONS.some((o) => o.daysAgo === start.daysAgo)) notOffered(`rough start ${start.daysAgo}`);
    startISO = addDays(todayISO, -start.daysAgo);
  }
  const currentCycle = getOnboardingCycle(
    start.kind === 'calendar',
    startISO,
    start.kind === 'calendar' ? start.end : undefined,
    stormLength,
    todayISO
  );
  return {
    state: {
      ...state,
      settings: getOnboardingSettings(cycleLength, stormLength, cycleVaries),
      log: { currentCycle, history: [] },
      logsByDate: {},
      lightRainDays: [],
      prefs: DEFAULT_PREFS,
    },
  };
}

// ---- Storms (Home's Update, Your cycles, Settings' Last storm) ----

function applyStorm(state: Onboarded, result: StormResult, what: string): Step {
  return result.ok ? { state: { ...state, log: result.log } } : { state, refused: `${what}: ${result.reason}` };
}

// Home's Update target: the storm under way or ending today (its end only), else a new storm.
export function updateTarget(state: Onboarded): number | null {
  return getUpdateTarget(state.log, state.todayISO);
}

// Home's Update on a new storm (no storm under way or ending today): any start and end its form offers.
export function logNewStorm(state: AppState, start: string, end: string | undefined): Step {
  const s = onboarded(state);
  if (updateTarget(s) !== null) notOffered('a new storm from Update while one is under way');
  if (!canSaveStorm(s.log, null, start, end, s.todayISO)) notOffered(`new storm ${start} → ${end ?? 'no end'}`);
  return applyStorm(s, addStorm(s.log, { periodStartDate: start, ...(end && { periodEndDate: end }) }, s.todayISO), 'new storm');
}

// Home's Update on the storm under way: its end only (or "Not ended yet").
export function endStormFromHome(state: AppState, end: string | undefined): Step {
  const s = onboarded(state);
  const index = updateTarget(s);
  if (index === null) notOffered('ending a storm from Update with none under way');
  const start = s.log.currentCycle.periodStartDate;
  if (!canSaveStorm(s.log, index, start, end, s.todayISO)) notOffered(`end ${end ?? 'none'} for the storm of ${start}`);
  return applyStorm(s, editStorm(s.log, index, { periodStartDate: start, ...(end && { periodEndDate: end }) }, s.todayISO), 'end');
}

// Your cycles' "Add a storm" (also the long-gap card's Add).
export function addForgottenStorm(state: AppState, start: string, end: string | undefined): Step {
  const s = onboarded(state);
  if (!canSaveStorm(s.log, null, start, end, s.todayISO)) notOffered(`added storm ${start} → ${end ?? 'no end'}`);
  return applyStorm(s, addStorm(s.log, { periodStartDate: start, ...(end && { periodEndDate: end }) }, s.todayISO), 'add');
}

// Your cycles' "Change dates" on any storm, or Settings' Last storm on the latest.
export function moveStorm(state: AppState, index: number, start: string, end: string | undefined): Step {
  const s = onboarded(state);
  if (index < 0 || index > s.log.history.length) notOffered(`storm #${index}`);
  if (!canSaveStorm(s.log, index, start, end, s.todayISO)) notOffered(`storm #${index} to ${start} → ${end ?? 'no end'}`);
  return applyStorm(s, editStorm(s.log, index, { periodStartDate: start, ...(end && { periodEndDate: end }) }, s.todayISO), 'move');
}

export function removeStorm(state: AppState, index: number): Step {
  const s = onboarded(state);
  if (index < 0 || index > s.log.history.length || s.log.history.length === 0) notOffered(`deleting storm #${index}`);
  return applyStorm(s, deleteStorm(s.log, index), 'delete');
}

// Your cycles' long-gap card, while it shows.
export function missedLogQuestion(state: Onboarded): MissedLogQuestion | null {
  const { settings, log } = state;
  return getMissedLogQuestion(
    log.history.map((c) => c.periodStartDate),
    log.currentCycle.periodStartDate,
    getAnswerPrior(settings),
    settings.keptLongCycles ?? []
  );
}

export function keepLongCycle(state: AppState): Step {
  const s = onboarded(state);
  const question = missedLogQuestion(s);
  if (!question) notOffered('"No, it was just long" without the card');
  const keptLongCycles = [...(s.settings.keptLongCycles ?? []), question.cycleStart];
  return { state: { ...s, settings: { ...s.settings, keptLongCycles } } };
}

// ---- Light rain (Update's choice step: shown when no storm is under way) ----

export function canMarkLightRain(state: Onboarded): boolean {
  return !!state.log.currentCycle.periodEndDate;
}

export function toggleLightRain(state: AppState): Step {
  const s = onboarded(state);
  if (!canMarkLightRain(s)) notOffered('light rain while a storm is under way');
  const { todayISO } = s;
  const marked = s.lightRainDays.includes(todayISO);
  const others = s.lightRainDays.filter((d) => d !== todayISO);
  return { state: { ...s, lightRainDays: marked ? others : [...others, todayISO].sort() } };
}

// ---- Settings ----

export function editableLengths(state: Onboarded): Record<LengthKind, boolean> {
  const { settings, log } = state;
  const averages = getEffectiveAverages(log.history, log.currentCycle.periodStartDate, settings);
  return getEditableLengths(averages.isFromHistory, getPeriodLengths(log.history).length);
}

export function stepSettingsLength(state: AppState, kind: LengthKind, direction: 1 | -1): Step {
  const s = onboarded(state);
  if (!editableLengths(s)[kind]) notOffered(`changing the ${kind} length once learned`);
  const days = kind === 'storm' ? s.settings.averagePeriodLength : s.settings.averageCycleLength;
  return { state: { ...s, settings: withLength(s.settings, kind, stepLength(kind, days, direction)) } };
}

export function setCycleVaries(state: AppState): Step {
  const s = onboarded(state);
  if (!editableLengths(s).cycle) notOffered('"It varies a lot" once learned');
  return { state: { ...s, settings: { ...s.settings, cycleVaries: true } } };
}

const withReminders = (state: Onboarded, reminders: ExportPrefs['reminders']): Step => ({
  state: { ...state, prefs: { ...state.prefs, reminders } },
});

export function switchReminder(state: AppState, kind: ReminderKind, on: boolean): Step {
  const s = onboarded(state);
  return withReminders(s, withReminderEnabled(s.prefs.reminders, kind, on, s.todayISO));
}

export function setJournalEvery(state: AppState, every: JournalFrequency): Step {
  const s = onboarded(state);
  return withReminders(s, withJournalFrequency(s.prefs.reminders, every, s.todayISO));
}

export function moveJournalTime(state: AppState, steps: number): Step {
  const s = onboarded(state);
  return withReminders(s, { ...s.prefs.reminders, journalTime: shiftJournalTime(s.prefs.reminders.journalTime, steps) });
}

// Home's storm offer, or the journal offer after a written page: once each.
export function answerOffer(state: AppState, offer: ReminderOffer, turnOn: boolean): Step {
  const s = onboarded(state);
  const { reminders, remindersOffered } = s.prefs;
  if (!shouldOfferReminders(offer, reminders, remindersOffered)) notOffered(`the ${offer} offer`);
  return {
    state: {
      ...s,
      prefs: {
        ...s.prefs,
        reminders: turnOn ? withOfferTurnedOn(reminders, offer, s.todayISO) : reminders,
        remindersOffered: { ...remindersOffered, [offer]: true },
      },
    },
  };
}

// ---- Journal (today's page only: past pages are locked; T14 lets today's be changed) ----

// The sky step's cards: the page's day's sky first (Home's painting, light rain included).
export function skyChoices(state: Onboarded, dateISO = state.todayISO) {
  const { settings, log, lightRainDays } = state;
  const status = getCycleStatus(settings, log.currentCycle, log.history, dateISO);
  return getSkyChoices(status, getDayPainting(dateISO, status, lightRainDays.includes(dateISO)));
}

// The pages whose "Change today's page" (or "Write today's page after all") button shows: the
// screen's own rule, so a page it wrongly offered would be changed here too.
export function changeablePages(state: Onboarded): string[] {
  return Object.keys(state.logsByDate).filter((date) => canEditPage(date, state.todayISO, state.logsByDate[date]));
}

// The sky step when changing a page: its saved sky stays on offer (a fifth card if needed).
export function changeSkyChoices(state: Onboarded, dateISO: string) {
  const saved = state.logsByDate[dateISO];
  return withSavedSky(skyChoices(state, dateISO), saved && !saved.skipped ? saved.sky : undefined);
}

export interface PageAnswers {
  sky: number; // which sky card (a page can't go past the sky step without one)
  moods: number[]; // indices into the offered moods (all of them, as after "more moods")
  notes: string;
}

export function writePage(state: AppState, answers: PageAnswers): Step {
  const s = onboarded(state);
  if (!canOpenJournal(s.todayISO, s.todayISO, false) || s.logsByDate[s.todayISO]) notOffered("today's page, already saved");
  const choice = skyChoices(s)[answers.sky] ?? notOffered(`sky card ${answers.sky}`);
  const { isToday: _today, ...sky } = choice;
  const offered = getMoodChoices(sky.phase, true);
  const mood = [...new Set(answers.moods.map((i) => offered[i] ?? notOffered(`mood ${i}`)))];
  if (mood.length > MAX_MOODS) notOffered(`${mood.length} moods`);
  const page = buildDayLog(s.todayISO, { sky, mood, notes: answers.notes });
  return { state: { ...s, logsByDate: { ...s.logsByDate, [s.todayISO]: page } } };
}

// "Change today's page": the steps filled with what's saved, Save replaces the page whole.
export function changePage(state: AppState, dateISO: string, answers: PageAnswers): Step {
  const s = onboarded(state);
  if (!changeablePages(s).includes(dateISO)) notOffered(`changing the page of ${dateISO}`);
  const choice = changeSkyChoices(s, dateISO)[answers.sky] ?? notOffered(`sky card ${answers.sky}`);
  const { isToday: _today, ...sky } = choice;
  const offered = getMoodChoices(sky.phase, true);
  const mood = [...new Set(answers.moods.map((i) => offered[i] ?? notOffered(`mood ${i}`)))];
  if (mood.length > MAX_MOODS) notOffered(`${mood.length} moods`);
  const page = buildDayLog(dateISO, { sky, mood, notes: answers.notes });
  return { state: { ...s, logsByDate: { ...s.logsByDate, [dateISO]: page } } };
}

// "I don't feel like journaling today".
export function restPage(state: AppState): Step {
  const s = onboarded(state);
  if (s.logsByDate[s.todayISO]) notOffered("resting today's page, already saved");
  return { state: { ...s, logsByDate: { ...s.logsByDate, [s.todayISO]: buildSkippedLog(s.todayISO) } } };
}

// ---- Backups and data ----

export function exportBackup(state: AppState): Step {
  const s = onboarded(state);
  const { settings, log, logsByDate, lightRainDays, prefs } = s;
  const file = buildExport(
    { settings, ...log, logsByDate, lightRainDays, prefs },
    `${s.todayISO}T12:00:00.000Z`
  );
  return { state: { ...s, files: [...s.files, JSON.stringify(file)] } };
}

// Restore from a file, in Settings or on Welcome: a file that can't be read changes nothing.
export function restoreBackup(state: AppState, fileIndex: number): Step {
  const text = state.files[fileIndex] ?? notOffered(`backup #${fileIndex}`);
  const read = readBackup(text);
  if (!read.ok) return { state, refused: `restore: ${read.problem}` };
  return { state: restored(state, read.backup) };
}

function restored(state: AppState, backup: Backup): AppState {
  const { settings, currentCycle, history, logsByDate, lightRainDays, prefs } = backup;
  return { ...state, settings, log: { currentCycle, history }, logsByDate, lightRainDays, prefs: prefs ?? DEFAULT_PREFS };
}

export function deleteAllData(state: AppState): Step {
  onboarded(state);
  return { state: { ...freshApp(state.todayISO), files: state.files } };
}

// ---- The phone ----

// The phone's day changes; on its next day (and at launch) Orage moves a storm logged for tomorrow
// to today when the date went back a day (RootNavigator → followPhoneDay).
export function moveClock(state: AppState, days: number): Step {
  return { state: followToday({ ...state, todayISO: addDays(state.todayISO, days) }) };
}

function followToday(state: AppState): AppState {
  const moved = state.log && followPhoneDay(state.log, state.todayISO);
  return moved ? { ...state, log: moved } : state;
}

// The app closed and opened again: everything saved is read back through the launch checks.
export function relaunch(state: AppState): Step {
  if (!isOnboarded(state)) return { state };
  const saved = JSON.parse(JSON.stringify(state)) as Onboarded; // what the phone keeps is JSON
  const settings = checkSettings(saved.settings).value ?? FALLBACK_SETTINGS;
  const log = checkCycleLog(saved.log.currentCycle, saved.log.history).value;
  if (!log) return { state, refused: 'relaunch: the storm log was set aside' };
  return {
    state: {
      ...state,
      settings,
      log,
      logsByDate: checkDayLogs(saved.logsByDate).value ?? {},
      lightRainDays: checkLightRainDays(saved.lightRainDays).value ?? [],
      prefs: {
        reminders: checkReminderPrefs(saved.prefs.reminders).value ?? DEFAULT_REMINDER_PREFS,
        remindersOffered: checkRemindersOffered(saved.prefs.remindersOffered).value ?? NO_REMINDERS_OFFERED,
        forecastView: checkOneOf(saved.prefs.forecastView, FORECAST_VIEWS).value ?? 'list',
      },
    },
  };
}
