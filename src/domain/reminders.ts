import { CurrentCycle, CycleRecord, CycleSettings } from './types';
import { addDays, formatWeekday } from './dateMath';
import { getEffectiveAverages } from './cycleStats';
import { getStormPush } from './cycleStatus';
import { ForecastPhase, getDayStatus, getStatusPhase } from './forecast';
import { hashDate } from './skies';
import { MessageKey, t } from '../i18n';
import { formatTime } from '../i18n/dates';

export type ReminderKind = 'stormComing' | 'stormLate' | 'stormStillLogged' | 'journal';

export const REMINDER_KINDS: ReminderKind[] = ['stormComing', 'stormLate', 'stormStillLogged', 'journal'];

export interface ReminderTime {
  hour: number; // 0-23, phone's local time
  minute: number;
}

// The storm reminders keep fixed times: "still logged" in the morning, in case the stop was
// forgotten; the others in the evening. Only the journal's time can be changed.
export const STORM_REMINDER_TIMES: Record<Exclude<ReminderKind, 'journal'>, ReminderTime> = {
  stormComing: { hour: 19, minute: 0 },
  stormLate: { hour: 19, minute: 0 },
  stormStillLogged: { hour: 9, minute: 0 },
};

export const DEFAULT_JOURNAL_TIME: ReminderTime = { hour: 21, minute: 0 };

// The journal time moves in half hours, from early morning to late evening.
export const JOURNAL_TIME_STEP_MINUTES = 30;
export const JOURNAL_TIME_BOUNDS = { earliest: { hour: 6, minute: 0 }, latest: { hour: 23, minute: 30 } };

function toMinutes({ hour, minute }: ReminderTime): number {
  return hour * 60 + minute;
}

export function shiftJournalTime(time: ReminderTime, steps: number): ReminderTime {
  const minutes = toMinutes(time) + steps * JOURNAL_TIME_STEP_MINUTES;
  const clamped = Math.min(Math.max(minutes, toMinutes(JOURNAL_TIME_BOUNDS.earliest)), toMinutes(JOURNAL_TIME_BOUNDS.latest));
  return { hour: Math.floor(clamped / 60), minute: clamped % 60 };
}

export function isJournalTimeAtBound(time: ReminderTime, bound: keyof typeof JOURNAL_TIME_BOUNDS): boolean {
  return toMinutes(time) === toMinutes(JOURNAL_TIME_BOUNDS[bound]);
}

// "9:00 PM" or "21:00" as the phone shows times; "21 h" in French.
export function formatReminderTime({ hour, minute }: ReminderTime): string {
  return formatTime(hour, minute);
}

// Settings' journal Time row. Android books reminders as inexact alarms, a few minutes late or
// up to an hour (exact ones need a permission Play keeps for alarm apps), so the row doesn't
// promise the minute (TEST_FINDINGS E12). The stepper picking it shows the time itself.
export function formatJournalTimeRow(time: ReminderTime): string {
  return t('reminders.around', { time: formatReminderTime(time) });
}

export const STORM_COMING_DAYS_BEFORE = [2, 1];
// "Has your storm stopped?": first on usual length + 3 days into a storm with no end, then every
// 3 days, 4 times at most (N1, user 2026-11-29: one missed morning left the storm open for good).
// A check whose day has gone by is skipped; the ones after it still come.
export const STILL_LOGGED_EXTRA_DAYS = 3;
export const STILL_LOGGED_EVERY_DAYS = 3;
export const STILL_LOGGED_CHECKS = 4;
// How often the journal nudge may come, in days; every day unless changed (only on days without
// a page, and each opening re-books the storm reminders too).
export const JOURNAL_FREQUENCIES = [1, 3, 7, 14] as const;
export type JournalFrequency = (typeof JOURNAL_FREQUENCIES)[number];
export const DEFAULT_JOURNAL_FREQUENCY: JournalFrequency = 1;
// Nudges are planned this many days ahead (at least 2), in case the app isn't opened for a while.
const JOURNAL_PLAN_AHEAD_DAYS = 28;
const JOURNAL_MIN_NUDGES_AHEAD = 2;

export function journalFrequencyLabel(days: JournalFrequency): string {
  return t(`reminders.every.${days}`);
}


export interface ReminderPrefs {
  enabled: Record<ReminderKind, boolean>;
  journalTime: ReminderTime;
  journalEvery: JournalFrequency; // days
  journalSince?: string; // ISO date the journal nudge was switched on, or its frequency changed
}

export const DEFAULT_REMINDER_PREFS: ReminderPrefs = {
  enabled: { stormComing: false, stormLate: false, stormStillLogged: false, journal: false },
  journalTime: DEFAULT_JOURNAL_TIME,
  journalEvery: DEFAULT_JOURNAL_FREQUENCY,
};

export interface ReminderInput {
  settings: CycleSettings;
  currentCycle: CurrentCycle;
  history: CycleRecord[];
  journalDates: string[]; // days with a journal page (written or skipped)
  prefs: ReminderPrefs;
  todayISO: string;
}

export interface PlannedReminder {
  kind: ReminderKind;
  date: string; // ISO date, phone's local day
  time: ReminderTime;
  title: string;
  body: string;
}

interface ReminderText {
  title: string;
  body: string;
}

// The storm is always "your storm". Read when used (getters), in the app's language.
const text = (key: string, values?: Record<string, string | number>): ReminderText => ({
  title: t(`${key}.title` as MessageKey, values),
  body: t(`${key}.body` as MessageKey, values),
});

// Three messages a season, picked by the season of the nudge's day to meet the mood it usually brings.
const JOURNAL_TEXTS_PER_SEASON = 3;
const JOURNAL_PHASES: ForecastPhase[] = ['menstrual', 'follicular', 'ovulation', 'luteal', 'late'];

export const REMINDER_COPY = {
  stormComing: {
    twoDaysBefore: (dayName: string): ReminderText => text('reminders.stormComing.twoDaysBefore', { day: dayName }),
    get dayBefore(): ReminderText {
      return text('reminders.stormComing.dayBefore');
    },
  },
  get stormLate(): ReminderText {
    return text('reminders.stormLate');
  },
  stormStillLogged: (days: number): ReminderText => text('reminders.stormStillLogged', { count: days }),
  get journal(): Record<ForecastPhase, ReminderText[]> {
    return Object.fromEntries(
      JOURNAL_PHASES.map((phase) => [
        phase,
        Array.from({ length: JOURNAL_TEXTS_PER_SEASON }, (_, i) => text(`reminders.journal.${phase}.${i}`)),
      ])
    ) as Record<ForecastPhase, ReminderText[]>;
  },
};

// Offered once each, in context (Home for the storm, a saved journal page for the journal), until
// answered. Turn on switches on the whole group.
export type ReminderOffer = 'storm' | 'journal';

export const REMINDER_OFFER_KINDS: Record<ReminderOffer, ReminderKind[]> = {
  storm: ['stormComing', 'stormLate', 'stormStillLogged'],
  journal: ['journal'],
};

export type RemindersOffered = Record<ReminderOffer, boolean>;

export const NO_REMINDERS_OFFERED: RemindersOffered = { storm: false, journal: false };

// Notifications refused: Settings' card and the offers say the same (REMINDER_OFFER_COPY.refused).
export const NOTIFICATIONS_OFF = {
  get label() {
    return t('reminders.notificationsOff.label');
  },
  get note() {
    return t('reminders.notificationsOff.note');
  },
};

// Settings' storm reminder rows, one per switch, worded alike ("your storm").
export const STORM_REMINDER_ROWS: { kind: Exclude<ReminderKind, 'journal'>; label: string; note: string }[] = (
  ['stormComing', 'stormLate', 'stormStillLogged'] as const
).map((kind) => ({
  kind,
  get label() {
    return t(`reminders.row.${kind}.label`);
  },
  get note() {
    return t(`reminders.row.${kind}.note`);
  },
}));

export const REMINDER_OFFER_COPY = {
  get storm(): ReminderText {
    return text('reminders.offer.storm');
  },
  get journal(): ReminderText {
    return text('reminders.offer.journal');
  },
  get refused(): ReminderText {
    return { title: NOTIFICATIONS_OFF.label, body: t('common.sentence', { text: NOTIFICATIONS_OFF.note }) };
  },
} satisfies Record<ReminderOffer | 'refused', ReminderText>;

// The prefs after a change in Settings or an offer (prefsStore and the story tests share these).
// The journal nudge counts its days from the day it was switched on or its frequency changed
// (or the last page).
export function withReminderEnabled(prefs: ReminderPrefs, kind: ReminderKind, enabled: boolean, todayISO: string): ReminderPrefs {
  return {
    ...prefs,
    enabled: { ...prefs.enabled, [kind]: enabled },
    journalSince: kind === 'journal' && enabled ? todayISO : prefs.journalSince,
  };
}

export function withJournalFrequency(prefs: ReminderPrefs, journalEvery: JournalFrequency, todayISO: string): ReminderPrefs {
  return { ...prefs, journalEvery, journalSince: todayISO };
}

// Turn on switches on the offer's whole group, the journal counting its days from today.
export function withOfferTurnedOn(prefs: ReminderPrefs, offer: ReminderOffer, todayISO: string): ReminderPrefs {
  const enabled = { ...prefs.enabled };
  REMINDER_OFFER_KINDS[offer].forEach((kind) => (enabled[kind] = true));
  return { ...prefs, enabled, journalSince: offer === 'journal' ? todayISO : prefs.journalSince };
}

// Not answered yet, and none of its reminders already on (switched on in Settings).
export function shouldOfferReminders(offer: ReminderOffer, prefs: ReminderPrefs, offered: RemindersOffered): boolean {
  return !offered[offer] && !REMINDER_OFFER_KINDS[offer].some((kind) => prefs.enabled[kind]);
}

// The journal message for a day: its season's set, one message per date (same date, same message).
export function getJournalReminderText(phase: ForecastPhase, dateISO: string): ReminderText {
  const texts = REMINDER_COPY.journal[phase];
  return texts[hashDate(dateISO) % texts.length];
}

// Every reminder due from today on, for the switches that are on. Some may fall earlier today
// than now; the scheduler skips moments already passed.
export function planReminders(input: ReminderInput): PlannedReminder[] {
  const { settings, currentCycle, history, journalDates, prefs, todayISO } = input;
  const averages = getEffectiveAverages(history, currentCycle.periodStartDate, settings);
  const start = currentCycle.periodStartDate;
  const reminders: PlannedReminder[] = [];

  const add = (kind: ReminderKind, date: string, time: ReminderTime, text: ReminderText) => {
    if (prefs.enabled[kind] && date >= todayISO) reminders.push({ kind, date, time, ...text });
  };

  // Not while a storm has no end logged: a forgotten end let "Clouds are gathering" come while
  // Home still showed that storm (TEST_FINDINGS E14). Logging the end books them, and the
  // morning check below asks for it.
  // A storm that ran long stretches its cycle (getStormPush): the next storm and "late" move with it.
  const push = getStormPush(averages, currentCycle, todayISO);
  const expectedNextStart = addDays(start, averages.cycleLength + push);
  for (const daysBefore of currentCycle.periodEndDate ? STORM_COMING_DAYS_BEFORE : []) {
    const date = addDays(expectedNextStart, -daysBefore);
    const text =
      daysBefore === 1
        ? REMINDER_COPY.stormComing.dayBefore
        : REMINDER_COPY.stormComing.twoDaysBefore(formatWeekday(expectedNextStart));
    add('stormComing', date, STORM_REMINDER_TIMES.stormComing, text);
  }

  if (currentCycle.periodEndDate) {
    // First day the Forecast calls late: the day after the range's last on-time start.
    const lateDate = addDays(start, averages.cycleLength + push + averages.variationWindow + 1);
    add('stormLate', lateDate, STORM_REMINDER_TIMES.stormLate, REMINDER_COPY.stormLate);
  } else {
    for (let check = 0; check < STILL_LOGGED_CHECKS; check++) {
      const stormDays = averages.periodLength + STILL_LOGGED_EXTRA_DAYS + check * STILL_LOGGED_EVERY_DAYS;
      add(
        'stormStillLogged',
        addDays(start, stormDays - 1),
        STORM_REMINDER_TIMES.stormStillLogged,
        REMINDER_COPY.stormStillLogged(stormDays)
      );
    }
  }

  // A nudge comes once `every` days have gone by without a page: `every` days after the last
  // page, and on the `every`-th day counted from the day the nudge was set (tonight, when daily).
  const every = prefs.journalEvery;
  const lastPage = journalDates.filter((d) => d <= todayISO).sort().at(-1);
  const firstNudges = [
    lastPage && addDays(lastPage, every),
    prefs.journalSince && addDays(prefs.journalSince, every - 1),
  ].filter((d): d is string => !!d);
  let nudge = firstNudges.sort().at(-1) ?? addDays(todayISO, every - 1);
  while (nudge < todayISO) nudge = addDays(nudge, every);
  const planUntil = addDays(todayISO, JOURNAL_PLAN_AHEAD_DAYS);
  for (let i = 0; i < JOURNAL_MIN_NUDGES_AHEAD || nudge <= planUntil; i++) {
    const phase = getStatusPhase(getDayStatus(settings, currentCycle, history, nudge, todayISO).status);
    add('journal', nudge, prefs.journalTime, getJournalReminderText(phase, nudge));
    nudge = addDays(nudge, every);
  }

  return reminders.sort((a, b) => (a.date + pad(a.time)).localeCompare(b.date + pad(b.time)));
}

// When a reminder goes off, on the phone's clock.
export function reminderMoment({ date, time }: Pick<PlannedReminder, 'date' | 'time'>): Date {
  const [year, month, day] = date.split('-').map(Number);
  return new Date(year, month - 1, day, time.hour, time.minute);
}

// One id per reminder and moment, so a new plan can tell what's already booked.
export function reminderId({ kind, date, time }: Pick<PlannedReminder, 'kind' | 'date' | 'time'>): string {
  return ['orage', kind, date, pad(time)].join('-');
}

export interface BookedReminder {
  id: string;
  title: string;
  body: string;
}

export interface BookingChanges {
  cancel: string[];
  book: (PlannedReminder & { id: string })[];
}

// How to go from what's booked on the phone to a new plan. A reminder already booked as planned
// is left alone: Android delivers reminders a little after their time (no exact alarms), so one
// cancelled and not rebooked once its moment had passed never came (storm reminders opened over
// after 7 PM, Xiaomi, 2026-12-19). Booked reminders out of the plan are cancelled; planned ones not
// yet booked are booked if their moment is still to come; changed words are rebooked if still to come.
export function getBookingChanges(booked: BookedReminder[], planned: PlannedReminder[], nowMs: number): BookingChanges {
  const wanted = new Map(planned.map((reminder) => [reminderId(reminder), reminder]));
  const toCome = (reminder: PlannedReminder) => reminderMoment(reminder).getTime() > nowMs;
  const cancel: string[] = [];
  const book: BookingChanges['book'] = [];
  const kept = new Set<string>();

  for (const { id, title, body } of booked) {
    const reminder = wanted.get(id);
    if (!reminder) cancel.push(id);
    else if ((reminder.title === title && reminder.body === body) || !toCome(reminder)) kept.add(id);
    else cancel.push(id);
  }
  for (const [id, reminder] of wanted) {
    if (!kept.has(id) && toCome(reminder)) book.push({ ...reminder, id });
  }
  return { cancel, book };
}

function pad({ hour, minute }: ReminderTime): string {
  return `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;
}
