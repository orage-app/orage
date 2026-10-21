import { CurrentCycle, CycleRecord, CycleSettings } from './types';
import { addDays, formatRelativeDay } from './dateMath';
import { getEffectiveAverages } from './cycleStats';
import { getStormPush } from './cycleStatus';
import { ForecastPhase, getDayStatus, getStatusPhase } from './forecast';
import { hashDate } from './skies';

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

// "9:00 PM" or "21:00", as the phone shows times.
export function formatReminderTime({ hour, minute }: ReminderTime): string {
  return new Date(2000, 0, 1, hour, minute).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
}

// Settings' journal Time row. Android books reminders as inexact alarms, a few minutes late or
// up to an hour (exact ones need a permission Play keeps for alarm apps), so the row doesn't
// promise the minute (TEST_FINDINGS E12). The stepper picking it shows the time itself.
export function formatJournalTimeRow(time: ReminderTime): string {
  return `Around ${formatReminderTime(time)}`;
}

export const STORM_COMING_DAYS_BEFORE = [2, 1];
export const STILL_LOGGED_EXTRA_DAYS = 3;
// How often the journal nudge may come, in days; every day unless changed (only on days without
// a page, and each opening re-books the storm reminders too).
export const JOURNAL_FREQUENCIES = [1, 3, 7, 14] as const;
export type JournalFrequency = (typeof JOURNAL_FREQUENCIES)[number];
export const DEFAULT_JOURNAL_FREQUENCY: JournalFrequency = 1;
// Nudges are planned this many days ahead (at least 2), in case the app isn't opened for a while.
const JOURNAL_PLAN_AHEAD_DAYS = 28;
const JOURNAL_MIN_NUDGES_AHEAD = 2;

const FREQUENCY_LABELS: Record<JournalFrequency, string> = {
  1: 'Every day',
  3: 'Every 3 days',
  7: 'Every week',
  14: 'Every 2 weeks',
};

export function journalFrequencyLabel(days: JournalFrequency): string {
  return FREQUENCY_LABELS[days];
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

// The storm is always "your storm".
export const REMINDER_COPY = {
  stormComing: {
    twoDaysBefore: (dayName: string): ReminderText => ({
      title: 'Clouds are gathering',
      body: `Your storm may roll in around ${dayName}.`,
    }),
    dayBefore: { title: 'The sky is darkening', body: 'Your storm may roll in tomorrow.' },
  },
  stormLate: { title: 'Your storm is running late', body: 'Has it arrived? Tap to update your sky.' },
  stormStillLogged: (days: number): ReminderText => ({
    title: 'Has your storm stopped?',
    body: `Your storm has been going for ${days} days. Tap to update your sky.`,
  }),
  // Picked by the season of the nudge's day, to meet the mood it usually brings.
  journal: {
    menstrual: [
      { title: 'Feeling stormy inside?', body: 'Writing it down can help you channel what’s rumbling.' },
      { title: 'Heavy clouds today?', body: 'Naming your feelings can lighten the load. Your journal is listening.' },
      { title: 'Thunder in your head?', body: 'Let your thoughts pour onto the page and give your mind some shelter.' },
    ],
    follicular: [
      { title: 'Clearing skies inside?', body: 'Jot down what’s blooming in your mind before it drifts away.' },
      { title: 'Fresh air in your thoughts?', body: 'A good season to set intentions. Plant a few in your journal.' },
      { title: 'Something sprouting?', body: 'Writing down new ideas helps them take root.' },
    ],
    ovulation: [
      { title: 'Sunshine in your mood?', body: 'Capture what’s lighting you up. Gratitude grows when it’s written down.' },
      { title: 'Clear skies in your head?', body: 'A bright mind is a good time to reflect. What’s going well?' },
      { title: 'Feeling radiant?', body: 'Keep a trace of this glow for cloudier days.' },
    ],
    luteal: [
      { title: 'A change in the wind?', body: 'Moods can shift fast this season. Writing helps you notice what’s moving.' },
      { title: 'Gray patches inside?', body: 'Your feelings make sense. Your journal can help you untangle them.' },
      { title: 'Leaves falling in your mind?', body: 'Let go of what’s weighing on you, one line at a time.' },
    ],
    late: [
      { title: 'Waiting for the weather to turn?', body: 'Uncertainty can stir up a lot. Writing can bring some calm.' },
      { title: 'Fog in your head?', body: 'Putting your thoughts into words can help the mist lift.' },
      { title: 'Restless skies?', body: 'Pause, breathe, and check in with yourself in your journal.' },
    ],
  } satisfies Record<ForecastPhase, ReminderText[]>,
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
  label: 'Notifications are off for Orage',
  note: 'Allow them in your phone’s settings',
};

// Settings' storm reminder rows, one per switch, worded alike ("your storm").
export const STORM_REMINDER_ROWS: { kind: Exclude<ReminderKind, 'journal'>; label: string; note: string }[] = [
  { kind: 'stormComing', label: 'Before your storm', note: '2 days and 1 day before, in the evening' },
  { kind: 'stormLate', label: 'If your storm is late', note: 'When it hasn’t come by the last day it was expected' },
  { kind: 'stormStillLogged', label: 'If your storm runs long', note: 'A morning check if it lasts longer than usual' },
];

export const REMINDER_OFFER_COPY = {
  storm: {
    title: 'A heads-up before your storm?',
    body: 'A note when clouds gather, and a quiet check if your storm runs late or long.',
  },
  journal: {
    title: 'A nudge to write again?',
    body: 'Each evening you haven’t written, a quiet note to check in with your inner weather.',
  },
  refused: { title: NOTIFICATIONS_OFF.label, body: `${NOTIFICATIONS_OFF.note}.` },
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
        : REMINDER_COPY.stormComing.twoDaysBefore(formatRelativeDay(expectedNextStart, date));
    add('stormComing', date, STORM_REMINDER_TIMES.stormComing, text);
  }

  if (currentCycle.periodEndDate) {
    // First day the Forecast calls late: the day after the range's last on-time start.
    const lateDate = addDays(start, averages.cycleLength + push + averages.variationWindow + 1);
    add('stormLate', lateDate, STORM_REMINDER_TIMES.stormLate, REMINDER_COPY.stormLate);
  } else {
    const stormDays = averages.periodLength + STILL_LOGGED_EXTRA_DAYS;
    add(
      'stormStillLogged',
      addDays(start, stormDays - 1),
      STORM_REMINDER_TIMES.stormStillLogged,
      REMINDER_COPY.stormStillLogged(stormDays)
    );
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

function pad({ hour, minute }: ReminderTime): string {
  return `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;
}
