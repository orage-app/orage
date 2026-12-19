import { CurrentCycle, CycleRecord, CycleSettings } from '../types';
import { CLINICAL_WORDS } from '../clinicalWords';
import { ForecastPhase } from '../forecast';
import {
  DEFAULT_JOURNAL_TIME,
  DEFAULT_REMINDER_PREFS,
  formatJournalTimeRow,
  formatReminderTime,
  getJournalReminderText,
  isJournalTimeAtBound,
  journalFrequencyLabel,
  shiftJournalTime,
  planReminders,
  reminderMoment,
  reminderId,
  getBookingChanges,
  BookedReminder,
  PlannedReminder,
  REMINDER_COPY,
  REMINDER_OFFER_COPY,
  NO_REMINDERS_OFFERED,
  NOTIFICATIONS_OFF,
  STORM_REMINDER_ROWS,
  shouldOfferReminders,
  ReminderInput,
  ReminderKind,
  ReminderPrefs,
} from '../reminders';

const fallback: CycleSettings = { averageCycleLength: 28, averagePeriodLength: 5 };
const allOn: ReminderPrefs = {
  enabled: { stormComing: true, stormLate: true, stormStillLogged: true, journal: true },
  journalTime: DEFAULT_JOURNAL_TIME,
  journalEvery: 14,
};
const stormOver: CurrentCycle = { periodStartDate: '2026-03-01', periodEndDate: '2026-03-05' };
const stormUnderWay: CurrentCycle = { periodStartDate: '2026-03-01' };

function plan(overrides: Partial<ReminderInput>) {
  return planReminders({
    settings: fallback,
    currentCycle: stormOver,
    history: [],
    journalDates: [],
    prefs: allOn,
    todayISO: '2026-03-10',
    ...overrides,
  });
}

function ofKind(kind: ReminderKind, overrides: Partial<ReminderInput>) {
  return plan(overrides).filter((r) => r.kind === kind);
}

describe('planReminders — storm reminders', () => {
  it('warns 2 days and 1 day before the forecast storm, in the evening', () => {
    // Next storm expected on day 29, Sunday March 29.
    expect(ofKind('stormComing', {})).toEqual([
      {
        kind: 'stormComing',
        date: '2026-03-27',
        time: { hour: 19, minute: 0 },
        title: 'Clouds are gathering',
        body: 'Your storm may roll in around Sunday.',
      },
      {
        kind: 'stormComing',
        date: '2026-03-28',
        time: { hour: 19, minute: 0 },
        title: 'The sky is darkening',
        body: 'Your storm may roll in tomorrow.',
      },
    ]);
  });

  it('asks about a late storm on the first day past the forecast range', () => {
    // Expected on day 29; with no cycle logged yet the range runs to a 34-day cycle (storm on day 35), so day 36 is the first late day.
    const [late] = ofKind('stormLate', {});
    expect(late).toMatchObject({ date: '2026-04-05', time: { hour: 19, minute: 0 } });
  });

  it('asks in the morning whether a storm still logged has passed, 3 days past its usual length, then every 3 days, 4 times', () => {
    const reminders = plan({ currentCycle: stormUnderWay, todayISO: '2026-03-03' });
    const stillLogged = reminders.filter((r) => r.kind === 'stormStillLogged');
    expect(stillLogged[0]).toEqual({
      kind: 'stormStillLogged',
      date: '2026-03-08',
      time: { hour: 9, minute: 0 },
      title: 'Has your storm stopped?',
      body: 'Your storm has been going for 8 days. Tap to update your sky.',
    });
    // N1: days 8, 11, 14, 17 of a 5-day storm, each counting its own days, then nothing.
    expect(stillLogged.map((r) => [r.date, r.body])).toEqual([
      ['2026-03-08', 'Your storm has been going for 8 days. Tap to update your sky.'],
      ['2026-03-11', 'Your storm has been going for 11 days. Tap to update your sky.'],
      ['2026-03-14', 'Your storm has been going for 14 days. Tap to update your sky.'],
      ['2026-03-17', 'Your storm has been going for 17 days. Tap to update your sky.'],
    ]);
    expect(stillLogged.every((r) => r.time.hour === 9 && r.time.minute === 0)).toBe(true);
    expect(reminders.some((r) => r.kind === 'stormLate')).toBe(false);
  });

  // N1: a storm logged days after it started (or a check missed) keeps the checks still to come.
  it('skips the checks whose day has gone by and keeps the rest of the series', () => {
    const dates = (todayISO: string) => ofKind('stormStillLogged', { currentCycle: stormUnderWay, todayISO }).map((r) => r.date);
    expect(dates('2026-03-08')).toEqual(['2026-03-08', '2026-03-11', '2026-03-14', '2026-03-17']);
    expect(dates('2026-03-10')).toEqual(['2026-03-11', '2026-03-14', '2026-03-17']);
    expect(dates('2026-03-15')).toEqual(['2026-03-17']);
    expect(dates('2026-03-17')).toEqual(['2026-03-17']);
    expect(dates('2026-03-18')).toEqual([]);
  });

  it('counts the checks from the storm’s own start and its learned length', () => {
    // A storm that started late in its cycle: still day 8 of that storm, whatever the forecast said.
    const lateStorm: CurrentCycle = { periodStartDate: '2026-03-20' };
    expect(ofKind('stormStillLogged', { currentCycle: lateStorm, todayISO: '2026-03-20' }).map((r) => r.date)).toEqual([
      '2026-03-27',
      '2026-03-30',
      '2026-04-02',
      '2026-04-05',
    ]);
    // A usual 7-day storm: days 10, 13, 16, 19.
    const longer = { ...fallback, averagePeriodLength: 7 };
    expect(ofKind('stormStillLogged', { settings: longer, currentCycle: stormUnderWay, todayISO: '2026-03-01' }).map((r) => r.body)).toEqual(
      [10, 13, 16, 19].map((n) => `Your storm has been going for ${n} days. Tap to update your sky.`)
    );
  });

  // TEST_FINDINGS E14: "Clouds are gathering" came while Home still showed the unended storm.
  it('gives no heads-up before the next storm while the current one has no end logged', () => {
    expect(ofKind('stormComing', { currentCycle: stormUnderWay, todayISO: '2026-03-03' })).toEqual([]);
    expect(ofKind('stormComing', { currentCycle: stormUnderWay, todayISO: '2026-03-26' })).toEqual([]);
    // Logged as ended (on any day), they're booked again: a 24-day storm leaves 17 dry days before
    // the next one (Apr 11, docs/features/forecast.md §15).
    const ended = { ...stormUnderWay, periodEndDate: '2026-03-24' };
    expect(ofKind('stormComing', { currentCycle: ended, todayISO: '2026-03-26' }).map((r) => r.date)).toEqual([
      '2026-04-09',
      '2026-04-10',
    ]);
  });

  it('never asks whether a storm has passed once it is logged as stopped', () => {
    expect(ofKind('stormStillLogged', {})).toEqual([]);
  });

  it('drops reminders whose day has gone by, keeps today’s', () => {
    expect(ofKind('stormComing', { todayISO: '2026-03-28' }).map((r) => r.date)).toEqual(['2026-03-28']);
    expect(ofKind('stormComing', { todayISO: '2026-03-29' })).toEqual([]);
    expect(ofKind('stormLate', { todayISO: '2026-04-05' })).toHaveLength(1);
    expect(ofKind('stormLate', { todayISO: '2026-04-06' })).toEqual([]);
    expect(ofKind('stormStillLogged', { currentCycle: stormUnderWay, todayISO: '2026-03-18' })).toEqual([]);
  });

  it('follows the lengths learned from past storms', () => {
    // Three 30-day cycles: the next storm is expected 30 days after the current one started.
    const history: CycleRecord[] = [
      { periodStartDate: '2025-11-02', periodEndDate: '2025-11-05' },
      { periodStartDate: '2025-12-02', periodEndDate: '2025-12-05' },
      { periodStartDate: '2026-01-01', periodEndDate: '2026-01-04' },
    ];
    const currentCycle: CurrentCycle = { periodStartDate: '2026-01-31', periodEndDate: '2026-02-03' };
    const reminders = plan({ history, currentCycle, todayISO: '2026-02-10' });
    expect(reminders.filter((r) => r.kind === 'stormComing').map((r) => r.date)).toEqual(['2026-02-28', '2026-03-01']); // storm on Mar 2
    // Steady cycles, a narrower range: up to a 33-day cycle, so day 35 is the first late day.
    expect(reminders.find((r) => r.kind === 'stormLate')?.date).toBe('2026-03-06');
  });
});

describe('planReminders — journal nudge', () => {
  it('nudges 14 days after the last page, then 14 days later, at its own time', () => {
    const nudges = ofKind('journal', {
      journalDates: ['2026-02-20', '2026-03-05'],
      prefs: { ...allOn, journalTime: { hour: 20, minute: 30 } },
    });
    expect(nudges.map((n) => n.date)).toEqual(['2026-03-19', '2026-04-02']);
    expect(nudges[0].time).toEqual({ hour: 20, minute: 30 });
  });

  it('counts from the day the nudge was set when that is later than the last page', () => {
    // Set on Mar 8: the 14th day counting Mar 8 is Mar 21.
    const nudges = ofKind('journal', { journalDates: ['2026-03-01'], prefs: { ...allOn, journalSince: '2026-03-08' } });
    expect(nudges.map((n) => n.date)).toEqual(['2026-03-21', '2026-04-04']);
  });

  it('counts from today with no page and no start day', () => {
    expect(ofKind('journal', {}).map((n) => n.date)).toEqual(['2026-03-23', '2026-04-06']);
  });

  it('daily: comes tonight when set today, then every evening for 4 weeks', () => {
    const nudges = ofKind('journal', { prefs: { ...allOn, journalEvery: 1, journalSince: '2026-03-10' } });
    expect(nudges[0].date).toBe('2026-03-10');
    expect(nudges.at(-1)?.date).toBe('2026-04-07');
    expect(nudges).toHaveLength(29);
  });

  it('daily: skips today once today’s page is written', () => {
    const nudges = ofKind('journal', {
      journalDates: ['2026-03-10'],
      prefs: { ...allOn, journalEvery: 1, journalSince: '2026-03-01' },
    });
    expect(nudges[0].date).toBe('2026-03-11');
  });

  it('every 3 days: 3 days after the last page, then every 3 days', () => {
    const nudges = ofKind('journal', {
      journalDates: ['2026-03-09'],
      prefs: { ...allOn, journalEvery: 3, journalSince: '2026-03-01' },
    });
    expect(nudges.slice(0, 3).map((n) => n.date)).toEqual(['2026-03-12', '2026-03-15', '2026-03-18']);
  });

  it('keeps the 14-day rhythm after a long silence', () => {
    // Jan 1 + 14 × 5 = Mar 12.
    expect(ofKind('journal', { journalDates: ['2026-01-01'] }).map((n) => n.date)).toEqual(['2026-03-12', '2026-03-26']);
  });
});

describe('planReminders — journal messages by season', () => {
  const texts = (phase: ForecastPhase) => REMINDER_COPY.journal[phase].map((t) => t.title);

  it('picks the message from the season of the nudge’s day', () => {
    // Mar 24 is day 24 (autumn); Apr 7 is day 10 of the next cycle (spring).
    const [autumn, spring] = ofKind('journal', { journalDates: ['2026-03-10'] });
    expect(texts('luteal')).toContain(autumn.title);
    expect(texts('follicular')).toContain(spring.title);
  });

  it('uses the winter messages on a storm day', () => {
    // Journal set on Feb 16: the first nudge lands on Mar 1, the storm's first day.
    const [nudge] = ofKind('journal', { todayISO: '2026-02-20', prefs: { ...allOn, journalSince: '2026-02-16' } });
    expect(nudge.date).toBe('2026-03-01');
    expect(texts('menstrual')).toContain(nudge.title);
  });

  it('gives each season, and the in-between days, several messages, the same one for the same date', () => {
    for (const phase of ['menstrual', 'follicular', 'ovulation', 'luteal', 'late'] as const) {
      expect(REMINDER_COPY.journal[phase].length).toBeGreaterThanOrEqual(2);
      expect(getJournalReminderText(phase, '2026-05-04')).toEqual(getJournalReminderText(phase, '2026-05-04'));
    }
  });

  it('uses every message of a season across a month of dates', () => {
    const seen = new Set<string>();
    for (let day = 1; day <= 30; day++) {
      seen.add(getJournalReminderText('luteal', `2026-06-${String(day).padStart(2, '0')}`).title);
    }
    expect(seen.size).toBe(REMINDER_COPY.journal.luteal.length);
  });
});

describe('planReminders — switches and order', () => {
  it('plans nothing with every switch off', () => {
    const allOff: ReminderPrefs = {
      ...allOn,
      enabled: { stormComing: false, stormLate: false, stormStillLogged: false, journal: false },
    };
    expect(plan({ prefs: allOff })).toEqual([]);
  });

  it('plans only the reminders switched on', () => {
    const onlyLate: ReminderPrefs = { ...allOn, enabled: { ...allOn.enabled, stormComing: false, journal: false } };
    expect(plan({ prefs: onlyLate }).map((r) => r.kind)).toEqual(['stormLate']);
  });

  it('lists reminders in time order', () => {
    const reminders = plan({ journalDates: ['2026-03-10'] });
    expect(reminders.map((r) => `${r.date} ${r.kind}`)).toEqual([
      '2026-03-24 journal',
      '2026-03-27 stormComing',
      '2026-03-28 stormComing',
      '2026-04-05 stormLate',
      '2026-04-07 journal',
    ]);
  });
});

describe('journal time', () => {
  it('moves in half hours', () => {
    expect(shiftJournalTime({ hour: 21, minute: 0 }, 1)).toEqual({ hour: 21, minute: 30 });
    expect(shiftJournalTime({ hour: 21, minute: 0 }, -3)).toEqual({ hour: 19, minute: 30 });
  });

  it('stays between 6:00 and 23:30', () => {
    expect(shiftJournalTime({ hour: 23, minute: 30 }, 1)).toEqual({ hour: 23, minute: 30 });
    expect(shiftJournalTime({ hour: 6, minute: 0 }, -1)).toEqual({ hour: 6, minute: 0 });
    expect(isJournalTimeAtBound({ hour: 23, minute: 30 }, 'latest')).toBe(true);
    expect(isJournalTimeAtBound({ hour: 6, minute: 0 }, 'earliest')).toBe(true);
    expect(isJournalTimeAtBound(DEFAULT_JOURNAL_TIME, 'latest')).toBe(false);
  });

  it('starts with every reminder off and the journal at 21:00, every day', () => {
    expect(Object.values(DEFAULT_REMINDER_PREFS.enabled).every((on) => !on)).toBe(true);
    expect(DEFAULT_REMINDER_PREFS.journalTime).toEqual({ hour: 21, minute: 0 });
    expect(DEFAULT_REMINDER_PREFS.journalEvery).toBe(1);
  });

  // TEST_FINDINGS E12: Android may deliver it a few minutes, up to an hour, late.
  it('reads as roughly that time in Settings, never the exact minute', () => {
    const time = { hour: 21, minute: 30 };
    expect(formatJournalTimeRow(time)).toBe(`Around ${formatReminderTime(time)}`);
  });

  it('names each frequency', () => {
    expect(journalFrequencyLabel(1)).toBe('Every day');
    expect(journalFrequencyLabel(14)).toBe('Every 2 weeks');
  });
});

describe('reminderMoment', () => {
  it('is the reminder’s day and time on the phone’s clock', () => {
    const moment = reminderMoment({ date: '2026-03-27', time: { hour: 19, minute: 30 } });
    expect([moment.getFullYear(), moment.getMonth(), moment.getDate(), moment.getHours(), moment.getMinutes()]).toEqual([
      2026, 2, 27, 19, 30,
    ]);
  });
});

describe('shouldOfferReminders', () => {
  it('offers each group until answered', () => {
    expect(shouldOfferReminders('storm', DEFAULT_REMINDER_PREFS, NO_REMINDERS_OFFERED)).toBe(true);
    expect(shouldOfferReminders('journal', DEFAULT_REMINDER_PREFS, NO_REMINDERS_OFFERED)).toBe(true);
    const stormAnswered = { ...NO_REMINDERS_OFFERED, storm: true };
    expect(shouldOfferReminders('storm', DEFAULT_REMINDER_PREFS, stormAnswered)).toBe(false);
    expect(shouldOfferReminders('journal', DEFAULT_REMINDER_PREFS, stormAnswered)).toBe(true);
  });

  it('stays quiet once one of its reminders is on', () => {
    const lateOn: ReminderPrefs = {
      ...DEFAULT_REMINDER_PREFS,
      enabled: { ...DEFAULT_REMINDER_PREFS.enabled, stormLate: true },
    };
    expect(shouldOfferReminders('storm', lateOn, NO_REMINDERS_OFFERED)).toBe(false);
    expect(shouldOfferReminders('journal', lateOn, NO_REMINDERS_OFFERED)).toBe(true);
  });
});

describe('reminder copy', () => {
  const allTexts = [
    REMINDER_COPY.stormComing.twoDaysBefore('Thursday'),
    REMINDER_COPY.stormComing.dayBefore,
    REMINDER_COPY.stormLate,
    REMINDER_COPY.stormStillLogged(8),
    ...Object.values(REMINDER_COPY.journal).flat(),
    ...Object.values(REMINDER_OFFER_COPY),
  ];

  it('keeps to weather and season words', () => {
    expect(JSON.stringify(allTexts)).not.toMatch(CLINICAL_WORDS);
  });

  it('says "your storm", never "the storm" or "a storm"', () => {
    const copy = allTexts.map((t) => `${t.title} ${t.body}`).join(' ');
    expect(copy).not.toMatch(/\b(the|a) storm\b/i);
  });
});

describe('Settings reminder rows', () => {
  it('has one row per storm reminder, each about "your storm"', () => {
    expect(STORM_REMINDER_ROWS.map((r) => r.kind)).toEqual(['stormComing', 'stormLate', 'stormStillLogged']);
    for (const row of STORM_REMINDER_ROWS) expect(row.label).toMatch(/your storm/);
  });

  it('keeps to weather words, with notes as phrases (no full stop)', () => {
    const texts = STORM_REMINDER_ROWS.flatMap((r) => [r.label, r.note]).concat(NOTIFICATIONS_OFF.label, NOTIFICATIONS_OFF.note);
    expect(texts.join(' ')).not.toMatch(CLINICAL_WORDS);
    for (const note of [...STORM_REMINDER_ROWS.map((r) => r.note), NOTIFICATIONS_OFF.note]) expect(note).not.toMatch(/\.$/);
  });

  it('says notifications are off the same way in Settings and in the offers', () => {
    expect(REMINDER_OFFER_COPY.refused).toEqual({
      title: NOTIFICATIONS_OFF.label,
      body: 'Allow them in your phone’s settings.',
    });
  });
});

// Storm reminders never came on a Xiaomi (2026-12-19): Android delivers reminders a little after
// their time, and each opening cancelled every booked reminder and rebooked only those to come,
// so one opened over just after 7 PM was cancelled before it was delivered.
describe('getBookingChanges', () => {
  const at = (date: string, hour: number, minute = 0) => new Date(Number(date.slice(0, 4)), Number(date.slice(5, 7)) - 1, Number(date.slice(8)), hour, minute).getTime();
  const reminder = (kind: ReminderKind, date: string, hour: number, title = `${kind} ${date}`): PlannedReminder => ({
    kind,
    date,
    time: { hour, minute: 0 },
    title,
    body: 'body',
  });
  const asBooked = (r: PlannedReminder): BookedReminder => ({ id: reminderId(r), title: r.title, body: r.body });

  const coming = reminder('stormComing', '2026-12-17', 19);
  const journal = reminder('journal', '2026-12-18', 8);
  const planned = [coming, journal];

  it('gives each reminder and moment its own id', () => {
    expect(reminderId(coming)).toBe('orage-stormComing-2026-12-17-19:00');
    expect(new Set(plan({ todayISO: '2026-03-20' }).map(reminderId)).size).toBe(plan({ todayISO: '2026-03-20' }).length);
  });

  it('books every planned reminder still to come when nothing is booked', () => {
    const { cancel, book } = getBookingChanges([], planned, at('2026-12-17', 12));
    expect(cancel).toEqual([]);
    expect(book.map((r) => r.id)).toEqual(planned.map(reminderId));
  });

  it('leaves reminders already booked as planned alone', () => {
    expect(getBookingChanges(planned.map(asBooked), planned, at('2026-12-17', 12))).toEqual({ cancel: [], book: [] });
  });

  it('never cancels a reminder whose moment has passed but that Android has not delivered yet', () => {
    // Opened at 7:10 PM, the 7 PM storm reminder still waiting to be delivered.
    const { cancel, book } = getBookingChanges(planned.map(asBooked), planned, at('2026-12-17', 19, 10));
    expect(cancel).not.toContain(reminderId(coming));
    expect(book).toEqual([]);
  });

  it('does not book a reminder whose moment has passed', () => {
    expect(getBookingChanges([], planned, at('2026-12-17', 19, 10)).book.map((r) => r.id)).toEqual([reminderId(journal)]);
  });

  it('cancels booked reminders the plan no longer has (old ids included)', () => {
    const old: BookedReminder = { id: 'a-random-id', title: 'old', body: '' };
    const { cancel, book } = getBookingChanges([...planned.map(asBooked), old], [journal], at('2026-12-17', 12));
    expect(cancel).toEqual([reminderId(coming), 'a-random-id']);
    expect(book).toEqual([]);
  });

  it('rebooks a reminder to come whose words changed (a language change)', () => {
    const french = { ...journal, title: 'Une page pour aujourd’hui' };
    const { cancel, book } = getBookingChanges(planned.map(asBooked), [coming, french], at('2026-12-17', 12));
    expect(cancel).toEqual([reminderId(journal)]);
    expect(book).toEqual([{ ...french, id: reminderId(journal) }]);
  });

  it('keeps a passed reminder whose words changed rather than lose it', () => {
    const french = { ...coming, title: 'Des nuages' };
    expect(getBookingChanges(planned.map(asBooked), [french, journal], at('2026-12-17', 19, 10))).toEqual({ cancel: [], book: [] });
  });
});
