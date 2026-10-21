// Walks someone through Orage one morning at a time (docs/features/story-tests.md §4–5): the clock
// moves, they act, then every promise looks at what the screens show; in the evening the journal
// nudge comes, and they may move its time. Tests only.
import { makeRandom, Random } from '../forecastSim/people';
import { Action, clockMove, pickAction } from './actions';
import { AppState, freshApp, isOnboarded, moveClock, moveJournalTime, Onboarded, Step } from './app';
import { knownFinding } from './known';
import { ACTION_PROMISES, Failure, Morning, MORNING_PROMISES } from './promises';
import { readScreens } from './screens';

export interface WalkFailure extends Failure {
  finding: string | null; // the open finding it comes from (known.ts), null if new
  walk: string; // who, for replaying
  state: AppState; // the app that morning (never changed afterwards)
  last: string[]; // the last actions before it
}

// How someone lives: how the clock moves each morning, and what they do.
export interface Policy {
  name: string;
  seed: number;
  start: string;
  mornings: number;
  fullOnChange: boolean; // a full morning after any storm or settings change (random walks change them most mornings)
  clock: (r: Random, morning: number) => number;
  act: (state: AppState, r: Random, morning: number) => { action: Action; run: () => { step: Step; label: string } }[];
}

export interface WalkOptions {
  fullEvery: number; // every nth morning sees the calendar's whole reach (and after any storm change)
  promises?: string[]; // only these (all by default)
}

export interface WalkResult {
  failures: WalkFailure[];
  refusals: WalkFailure[]; // promise A2: an action offered on screen and refused
  actions: Map<string, number>;
  mornings: number; // checked
}

// A random walker: any action the screens offer, any clock move.
export function randomPolicy(seed: number, mornings: number): Policy {
  return {
    name: `random #${seed}`,
    seed,
    start: '2026-01-01',
    mornings,
    fullOnChange: false,
    clock: (r) => clockMove(r),
    act: (state, r) => {
      const count = isOnboarded(state) ? r.intBetween(0, 2) : 1;
      const runs = [];
      let s = state;
      for (let i = 0; i < count; i++) {
        const action = pickAction(s, r);
        const ran = action.run(s, r);
        runs.push({ action, run: () => ran });
        s = ran.step.state;
      }
      return runs;
    },
  };
}

const json = (v: unknown) => JSON.stringify(v);
const pairsOf = (s: AppState) =>
  s.log ? [...s.log.history, s.log.currentCycle].filter((c) => c.periodEndDate).map((c) => `${c.periodStartDate}|${c.periodEndDate}`) : [];

export function walk(policy: Policy, options: WalkOptions): WalkResult {
  const r = makeRandom(policy.seed);
  const evening = makeRandom(policy.seed + 7919); // the evening's own dice, so mornings replay alike
  let state: AppState = freshApp(policy.start);
  let prev: Morning | null = null;
  let maxToday = state.todayISO;
  const endsGiven = new Set<string>();
  const last: string[] = [];
  const result: WalkResult = { failures: [], refusals: [], actions: new Map(), mornings: 0 };
  const checks = Object.entries(MORNING_PROMISES).filter(([id]) => !options.promises || options.promises.includes(id));
  const actionChecks = Object.entries(ACTION_PROMISES).filter(([id]) => !options.promises || options.promises.includes(id));

  const record = (list: WalkFailure[], f: Failure) =>
    list.push({ ...f, finding: knownFinding(f, { state, prev }), walk: policy.name, state, last: last.slice(-4) });

  for (let m = 0; m < policy.mornings; m++) {
    state = moveClock(state, policy.clock(r, m)).state;
    pairsOf(state).forEach((p) => endsGiven.add(p)); // an end moved with the phone's day is still the one logged
    if (state.todayISO > maxToday) maxToday = state.todayISO;
    let stormChanged = false;

    for (const { action, run } of policy.act(state, r, m)) {
      const before = state;
      const { step, label } = run();
      last.push(`${before.todayISO} ${label}`);
      result.actions.set(action.name, (result.actions.get(action.name) ?? 0) + 1);
      if (step.refused) record(result.refusals, { promise: 'A2', date: before.todayISO, detail: `${label} → ${step.refused}` });
      state = step.state;
      if (action.name !== 'relaunch') pairsOf(state).forEach((p) => endsGiven.add(p));
      if (json(before.log) !== json(state.log) || json(before.settings) !== json(state.settings)) stormChanged = true;
      for (const [id, check] of actionChecks) {
        const problem = check({ before, after: state, action: action.name, label });
        if (problem) record(result.failures, { promise: id, date: before.todayISO, detail: problem });
      }
    }

    if (!isOnboarded(state)) {
      prev = null;
      continue;
    }
    const full = (policy.fullOnChange && stormChanged) || m % options.fullEvery === 0;
    let now: Morning;
    try {
      now = { state, screens: readScreens(state, full), full };
    } catch (e) {
      record(result.failures, { promise: 'L2', date: state.todayISO, detail: `a screen throws: ${String(e)}` });
      prev = null;
      continue;
    }
    const sameData = !!prev && json(prev.state.log) === json(state.log) && json(prev.state.settings) === json(state.settings);
    for (const [id, check] of checks) {
      try {
        check({ now, prev, sameData, maxToday, endsGiven }).forEach((f) => record(result.failures, f));
      } catch (e) {
        record(result.failures, { promise: id, date: state.todayISO, detail: `the check throws: ${String(e)}` });
      }
    }
    result.mornings++;
    prev = now;
    eveningOf(state as Onboarded, now, evening, (f) => record(result.failures, f));
  }
  return result;
}

const minutes = ({ hour, minute }: { hour: number; minute: number }) => hour * 60 + minute;

// The evening: today's journal nudge comes at its time; now and then the walk asks what moving
// the time later would book (the change itself isn't kept). I5b: a nudge at the new time, as the
// person moving it expects (user, 2026-10-21).
function eveningOf(state: Onboarded, now: Morning, r: Random, fail: (f: Failure) => void) {
  const today = state.todayISO;
  const nudge = now.screens.reminders.find((x) => x.kind === 'journal' && x.date === today);
  if (!nudge || r.uniform() > 0.05) return; // no nudge tonight (or the walk leaves the time alone)
  const later = moveJournalTime(state, r.intBetween(1, 4)).state as Onboarded;
  const moved = minutes(later.prefs.reminders.journalTime);
  if (moved <= minutes(nudge.time)) return; // already at the latest time
  const again = readScreens(later, false).reminders.find((x) => x.kind === 'journal' && x.date === today);
  if (!again || minutes(again.time) !== moved) {
    fail({ promise: 'I5b', date: today, detail: `the journal time moved later tonight, but no nudge at the new time (${again ? minutes(again.time) : 'none'} min)` });
  }
}


// The first failures of each promise, with what's needed to replay them.
export function report(failures: WalkFailure[]): string[] {
  const shown = new Map<string, number>();
  return failures.flatMap((f) => {
    const count = shown.get(f.promise) ?? 0;
    shown.set(f.promise, count + 1);
    if (count >= 3) return count === 3 ? [`${f.promise}: …more`] : [];
    return [`${f.promise} | ${f.walk} | ${f.date} | ${f.detail} | log ${JSON.stringify(f.state.log)} | after: ${f.last.join(' ; ')}`];
  });
}
