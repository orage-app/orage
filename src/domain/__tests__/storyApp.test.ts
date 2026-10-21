import { addDays } from '../dateMath';
import { makeRandom } from '../forecastSim/people';
import { DEFAULT_REMINDER_PREFS, withJournalFrequency, withOfferTurnedOn, withReminderEnabled } from '../reminders';
import { getEditableLengths } from '../settings';
import { CycleLog, isValidCycleLog } from '../stormLog';
import { ACTIONS, clockMove, pickAction } from '../storyWalk/actions';
import {
  addForgottenStorm,
  AppState,
  deleteAllData,
  exportBackup,
  freshApp,
  isOnboarded,
  keepLongCycle,
  missedLogQuestion,
  moveClock,
  Onboarded,
  onboard,
  restoreBackup,
} from '../storyWalk/app';

// The story tests' app (docs/features/story-tests.md, step 1): every action the screens offer,
// through the same rules. Random walks check that nothing offered is refused (promise A2) and the
// storm log stays in order (A1); the promises themselves come in step 2.

const WALKS = 30;
const MORNINGS = 300;

// TEST_FINDINGS E32 (open): once the phone's date goes back before a logged storm, every storm
// save is refused. Excused only then; the test below says when it's fixed.
const stormAfterToday = ({ log, todayISO }: AppState) =>
  !!log && [...log.history, log.currentCycle].some((c) => (c.periodEndDate ?? c.periodStartDate) > todayISO);

interface Walked {
  refusals: string[];
  e32: number;
  invalid: string[];
  counts: Map<string, number>;
}

function walk(seed: number): Walked {
  const r = makeRandom(seed);
  let state: AppState = freshApp('2026-01-01');
  const out: Walked = { refusals: [], e32: 0, invalid: [], counts: new Map() };
  for (let m = 0; m < MORNINGS; m++) {
    state = moveClock(state, clockMove(r)).state;
    const actions = isOnboarded(state) ? r.intBetween(0, 2) : 1;
    for (let a = 0; a < actions; a++) {
      const action = pickAction(state, r);
      const { step, label } = action.run(state, r);
      out.counts.set(action.name, (out.counts.get(action.name) ?? 0) + 1);
      if (step.refused && stormAfterToday(state)) out.e32++;
      else if (step.refused) out.refusals.push(`seed ${seed}, ${state.todayISO}: ${label} → ${step.refused}`);
      state = step.state;
      if (state.log && !isValidCycleLog(state.log)) {
        out.invalid.push(`seed ${seed}, ${state.todayISO}: ${label} → ${JSON.stringify(state.log)}`);
      }
    }
  }
  return out;
}

const walks = Array.from({ length: WALKS }, (_, i) => walk(1000 + i));

describe('story app, random walks', () => {
  it('never refuses what a screen offers (A2)', () => {
    expect(walks.flatMap((w) => w.refusals).slice(0, 5)).toEqual([]);
  });

  it('still finds E32 (remove this test and the excuse with its fix)', () => {
    expect(walks.reduce((n, w) => n + w.e32, 0)).toBeGreaterThan(0);
  });

  it('keeps the storm log in order (A1)', () => {
    expect(walks.flatMap((w) => w.invalid).slice(0, 5)).toEqual([]);
  });

  // The long-gap card needs steady cycles, which random dates almost never make: it has its own
  // test below (and the realistic people walk into it).
  const STEADY_ONLY = ['answer the long-gap card'];

  it('tries every other action', () => {
    const tried = new Set(walks.flatMap((w) => [...w.counts.keys()]));
    expect(ACTIONS.map((a) => a.name).filter((name) => !tried.has(name) && !STEADY_ONLY.includes(name))).toEqual([]);
  });

  it('walks the same way on every run', () => {
    expect(walk(7).counts).toEqual(walk(7).counts);
  });
});

describe('story app, actions', () => {
  const onboarded = onboard(freshApp('2026-03-10'), {
    start: { kind: 'calendar', start: '2026-03-01', end: '2026-03-05' },
    stormLength: 5,
    cycleLength: 28,
    cycleVaries: false,
  }).state;

  it('onboards as the onboarding screen saves', () => {
    expect(onboarded.settings).toEqual({ averageCycleLength: 28, averagePeriodLength: 5 });
    expect(onboarded.log).toEqual({ currentCycle: { periodStartDate: '2026-03-01', periodEndDate: '2026-03-05' }, history: [] });
  });

  it('throws on an action no screen offers', () => {
    expect(() => onboard(onboarded, { start: { kind: 'rough', daysAgo: 0 }, stormLength: 5, cycleLength: 28, cycleVaries: false })).toThrow(
      'not offered'
    );
  });

  // Steady 28-day cycles with one 56-day gap: the card shows, and either answer takes it away.
  const steady = (): Onboarded => {
    const starts = ['2025-01-01', '2025-01-29', '2025-02-26', '2025-03-26', '2025-05-21', '2025-06-18'];
    const storms = starts.map((start) => ({ periodStartDate: start, periodEndDate: addDays(start, 4) }));
    const log: CycleLog = { history: storms.slice(0, -1), currentCycle: storms[storms.length - 1] };
    return { ...(onboarded as Onboarded), todayISO: '2025-06-25', log };
  };

  it('answers the long-gap card either way', () => {
    const state = steady();
    const question = missedLogQuestion(state);
    expect(question).toMatchObject({ cycleStart: '2025-03-26', nextStart: '2025-05-21' });
    expect(missedLogQuestion(keepLongCycle(state).state as Onboarded)).toBeNull();
    const added = addForgottenStorm(state, question!.likelyDay, addDays(question!.likelyDay, 4));
    expect(added.refused).toBeUndefined();
    expect(missedLogQuestion(added.state as Onboarded)).toBeNull();
  });

  it('gives back the same app from a backup, after Delete my data too', () => {
    const exported = exportBackup(onboarded).state;
    const wiped = deleteAllData(exported).state;
    expect(wiped.settings).toBeNull();
    const back = restoreBackup(wiped, 0).state;
    const { files: _files, ...rest } = back;
    const { files: _before, ...before } = exported;
    expect(rest).toEqual(before);
  });
});

describe('getEditableLengths', () => {
  it('lets both change while the onboarding answer leads', () => {
    expect(getEditableLengths(false, 0)).toEqual({ cycle: true, storm: true });
    expect(getEditableLengths(false, 2)).toEqual({ cycle: true, storm: true });
  });

  it('keeps the storm length editable until a storm length is logged', () => {
    expect(getEditableLengths(true, 0)).toEqual({ cycle: false, storm: true });
    expect(getEditableLengths(true, 1)).toEqual({ cycle: false, storm: false });
  });
});

describe('reminder prefs changes', () => {
  it('counts the journal nudge from the day it is switched on, not other switches', () => {
    expect(withReminderEnabled(DEFAULT_REMINDER_PREFS, 'journal', true, '2026-05-01').journalSince).toBe('2026-05-01');
    expect(withReminderEnabled(DEFAULT_REMINDER_PREFS, 'stormLate', true, '2026-05-01').journalSince).toBeUndefined();
    expect(withReminderEnabled(DEFAULT_REMINDER_PREFS, 'journal', false, '2026-05-01').journalSince).toBeUndefined();
  });

  it('counts from the day the frequency changes', () => {
    expect(withJournalFrequency(DEFAULT_REMINDER_PREFS, 7, '2026-05-02')).toMatchObject({ journalEvery: 7, journalSince: '2026-05-02' });
  });

  it("turns an offer's whole group on", () => {
    expect(withOfferTurnedOn(DEFAULT_REMINDER_PREFS, 'storm', '2026-05-03').enabled).toEqual({
      stormComing: true,
      stormLate: true,
      stormStillLogged: true,
      journal: false,
    });
    expect(withOfferTurnedOn(DEFAULT_REMINDER_PREFS, 'journal', '2026-05-03')).toMatchObject({ journalSince: '2026-05-03' });
  });
});
