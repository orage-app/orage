import { CurrentCycle, CycleRecord, CycleSettings } from './types';
import { addDays, formatRelativeDay } from './dateMath';
import { getEffectiveAverages } from './cycleStats';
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

export const STORM_COMING_DAYS_BEFORE = [2, 1];
export const STILL_LOGGED_EXTRA_DAYS = 3;
export const JOURNAL_NUDGE_EVERY_DAYS = 14;
const JOURNAL_NUDGES_AHEAD = 2;

export interface ReminderPrefs {
  enabled: Record<ReminderKind, boolean>;
  journalTime: ReminderTime;
  journalSince?: string; // ISO date the journal nudge was switched on
}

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
    title: 'Has your storm passed?',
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
      { title: 'Grey patches inside?', body: 'Your feelings make sense. Your journal can help you untangle them.' },
      { title: 'Leaves falling in your mind?', body: 'Let go of what’s weighing on you, one line at a time.' },
    ],
    late: [
      { title: 'Waiting for the weather to turn?', body: 'Uncertainty can stir up a lot. Writing can bring some calm.' },
      { title: 'Fog in your head?', body: 'Putting your thoughts into words can help the mist lift.' },
      { title: 'Restless skies?', body: 'Pause, breathe, and check in with yourself in your journal.' },
    ],
  } satisfies Record<ForecastPhase, ReminderText[]>,
};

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

  const expectedNextStart = addDays(start, averages.cycleLength);
  for (const daysBefore of STORM_COMING_DAYS_BEFORE) {
    const date = addDays(expectedNextStart, -daysBefore);
    const text =
      daysBefore === 1
        ? REMINDER_COPY.stormComing.dayBefore
        : REMINDER_COPY.stormComing.twoDaysBefore(formatRelativeDay(expectedNextStart, date));
    add('stormComing', date, STORM_REMINDER_TIMES.stormComing, text);
  }

  if (currentCycle.periodEndDate) {
    // First day the Forecast calls late: past cycleLength + variationWindow days.
    const lateDate = addDays(start, averages.cycleLength + averages.variationWindow);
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

  const lastPage = journalDates.filter((d) => d <= todayISO).sort().at(-1);
  const since = [lastPage, prefs.journalSince].filter((d): d is string => !!d).sort().at(-1) ?? todayISO;
  // The first nudge still ahead, then the next one, every JOURNAL_NUDGE_EVERY_DAYS from `since`.
  let nudge = addDays(since, JOURNAL_NUDGE_EVERY_DAYS);
  while (nudge < todayISO) nudge = addDays(nudge, JOURNAL_NUDGE_EVERY_DAYS);
  for (let i = 0; i < JOURNAL_NUDGES_AHEAD; i++) {
    const phase = getStatusPhase(getDayStatus(settings, currentCycle, history, nudge, todayISO).status);
    add('journal', nudge, prefs.journalTime, getJournalReminderText(phase, nudge));
    nudge = addDays(nudge, JOURNAL_NUDGE_EVERY_DAYS);
  }

  return reminders.sort((a, b) => (a.date + pad(a.time)).localeCompare(b.date + pad(b.time)));
}

function pad({ hour, minute }: ReminderTime): string {
  return `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;
}
