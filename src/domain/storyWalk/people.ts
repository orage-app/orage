// Made-up people for the story tests (tests only, never imported by the app): how their storms
// really come, and how they live with Orage: logging on Home (late, or forgetting the end, as their
// habits say), Your cycles for what Home can't do, light rain, the journal, the reminder offers,
// a backup now and then. A fixed seed per kind gives the same people on every run, so a failure
// can be replayed (docs/features/story-tests.md §5).
import { MOOD_ICONS } from '../../content/moodIcons';
import { addDays } from '../dateMath';
import { makeRandom, Random } from '../forecastSim/people';
import { JournalFrequency, shouldOfferReminders } from '../reminders';
import { getEffectiveAverages } from '../cycleStats';
import { canSaveStorm, findStormOn, getFittingEnd } from '../stormLog';
import { CycleSettings } from '../types';
import { Action, ACTIONS } from './actions';
import {
  addForgottenStorm,
  answerOffer,
  canMarkLightRain,
  endStormFromHome,
  exportBackup,
  isOnboarded,
  keepLongCycle,
  logNewStorm,
  missedLogQuestion,
  moveStorm,
  Onboarded,
  onboard,
  relaunch,
  restPage,
  setJournalEvery,
  Step,
  toggleLightRain,
  updateTarget,
  writePage,
} from './app';
import { Policy } from './walker';

export interface StoryStorm {
  gap: number; // days from the previous storm's start (the first: days before onboarding)
  length: number; // days it really lasts
  startDelay: number; // days after it starts that the person logs it
  endDelay: number | null; // days after it ends that they log the end; null: never
  missed: boolean; // never logged at all
}

export interface StoryPerson {
  name: string;
  settings: CycleSettings; // the onboarding answers
  storms: StoryStorm[]; // oldest first; the first one is under way or just past at onboarding
  lightRainChance: number; // per day, the chance they mark light rain
  journalChance: number; // per day, the chance they write a page
  journalEvery: JournalFrequency;
  editsPast: boolean; // now and then moves an old storm's dates in Your cycles
}

const KINDS = {
  // 28 ± 1, logs on the day.
  steady: (r: Random) => person(r, { cycle: () => r.normalInt(28, 1), storm: () => r.intBetween(4, 6) }),
  // 21 to 45 days.
  irregular: (r: Random) => person(r, { cycle: () => r.intBetween(21, 45), storm: () => r.intBetween(3, 7), answer: 32 }),
  // 6 to 9 day storms.
  longStorms: (r: Random) => person(r, { cycle: () => r.normalInt(29, 2), storm: () => r.intBetween(6, 9), stormAnswer: 7 }),
  // 2 to 3 day storms.
  shortStorms: (r: Random) => person(r, { cycle: () => r.normalInt(27, 2), storm: () => r.intBetween(2, 3), stormAnswer: 3 }),
  // Onboarding's "It varies a lot".
  varies: (r: Random) => person(r, { cycle: () => r.intBetween(24, 50), storm: () => r.intBetween(3, 7), varies: true }),
  // Forgets to log the end now and then, or logs it days later.
  forgetsEnds: (r: Random) =>
    person(r, {
      cycle: () => r.normalInt(28, 2),
      storm: () => r.intBetween(4, 6),
      endDelay: () => (r.uniform() < 0.3 ? null : r.intBetween(0, 6)),
    }),
  // Logs starts a day or two late, and misses a whole storm now and then.
  lateLogger: (r: Random) =>
    person(r, {
      cycle: () => r.normalInt(28, 2),
      storm: () => r.intBetween(4, 6),
      startDelay: () => r.intBetween(0, 2),
      missed: () => r.uniform() < 0.1,
    }),
  // Storms that come weeks late now and then.
  lateStorms: (r: Random) =>
    person(r, { cycle: () => (r.uniform() < 0.25 ? r.intBetween(40, 70) : r.normalInt(28, 2)), storm: () => r.intBetween(4, 6) }),
  // 90 to 180 days between storms, and says so.
  veryLong: (r: Random) => person(r, { cycle: () => r.intBetween(90, 180), storm: () => r.intBetween(4, 6), answer: 120 }),
  // A new normal: four cycles of 28, then about 120 for good.
  newNormal: (r: Random) =>
    person(r, { cycle: (i) => (i < 5 ? r.normalInt(28, 1) : r.normalInt(120, 10)), storm: () => r.intBetween(4, 6) }),
  // Steady, but goes back to Your cycles to move old storms by a day or two.
  editsPast: (r: Random) => person(r, { cycle: () => r.normalInt(28, 2), storm: () => r.intBetween(4, 6), editsPast: true }),
} satisfies Record<string, (r: Random) => StoryPerson>;

export type StoryKind = keyof typeof KINDS;
export const STORY_KINDS = Object.keys(KINDS) as StoryKind[];

interface Habits {
  cycle: (i: number) => number;
  storm: () => number;
  answer?: number;
  stormAnswer?: number;
  varies?: boolean;
  startDelay?: () => number;
  endDelay?: () => number | null;
  missed?: () => boolean;
  editsPast?: boolean;
}

const STORMS = 16; // enough for a year of the shortest cycles here

function person(r: Random, h: Habits): StoryPerson {
  const storms: StoryStorm[] = Array.from({ length: STORMS }, (_, i) => ({
    gap: i === 0 ? r.intBetween(0, 20) : h.cycle(i),
    length: h.storm(),
    startDelay: h.startDelay?.() ?? 0,
    endDelay: h.endDelay ? h.endDelay() : 0,
    missed: i > 0 && (h.missed?.() ?? false),
  }));
  return {
    name: '',
    settings: {
      averageCycleLength: h.answer ?? 28,
      averagePeriodLength: h.stormAnswer ?? 5,
      ...(h.varies ? { cycleVaries: true } : {}),
    },
    storms,
    lightRainChance: 0.03,
    journalChance: r.uniform() * 0.6,
    journalEvery: ([1, 3, 7] as const)[r.intBetween(0, 2)],
    editsPast: h.editsPast ?? false,
  };
}

// A seed from the kind's name, so each kind has its own people.
export function seedOf(name: string): number {
  return [...name].reduce((seed, c) => (Math.imul(seed, 31) + c.charCodeAt(0)) | 0, 5000);
}

export function generateStoryPeople(kind: StoryKind, count: number): StoryPerson[] {
  const random = makeRandom(seedOf(kind));
  return Array.from({ length: count }, (_, i) => ({ ...KINDS[kind](random), name: `${kind} #${i}` }));
}

export const WALK_START = '2026-01-01'; // onboarding day
export const WALK_DAYS = 365;

// Each storm's real start and end, from the person's gaps and lengths.
export function realStorms(person: StoryPerson) {
  let start = addDays(WALK_START, -person.storms[0].gap);
  return person.storms.map((storm, i) => {
    if (i > 0) start = addDays(start, storm.gap);
    return { ...storm, start, end: addDays(start, storm.length - 1) };
  });
}

const actionNamed = (name: string): Action => ACTIONS.find((a) => a.name === name) as Action;

// How the person lives with Orage, one morning at a time.
export function personPolicy(p: StoryPerson): Policy {
  const storms = realStorms(p);
  const first = storms[0];
  return {
    name: p.name,
    seed: seedOf(p.name),
    start: WALK_START,
    mornings: WALK_DAYS,
    fullOnChange: true,
    clock: (_, m) => (m === 0 ? 0 : 1),
    act: (start, r, m) => {
      const runs: { action: Action; run: () => { step: Step; label: string } }[] = [];
      let state = start;
      const doing = (name: string, label: string, step: Step) => {
        runs.push({ action: actionNamed(name), run: () => ({ step, label }) });
        state = step.state;
      };
      const today = state.todayISO;

      if (m === 0) {
        // Onboarding on the calendar: the last storm's start, and its end if it's over.
        const answers = {
          start: { kind: 'calendar' as const, start: first.start, ...(first.end < today && { end: first.end }) },
          stormLength: p.settings.averagePeriodLength,
          cycleLength: p.settings.averageCycleLength,
          cycleVaries: !!p.settings.cycleVaries,
        };
        doing('onboard', `onboard ${JSON.stringify(answers)}`, onboard(state, answers));
        return runs;
      }
      if (!isOnboarded(state)) return runs;

      // The morning's logging: a new storm on Home (or Your cycles when Home is on another storm),
      // then any end that's due.
      storms.forEach((storm, i) => {
        const s = state as Onboarded;
        if (i > 0 && !storm.missed && today === addDays(storm.start, storm.startDelay)) {
          const fromHome = updateTarget(s) === null;
          const end = storm.end < today ? storm.end : undefined;
          if (fromHome) doing('log a new storm on Home', `log the storm of ${storm.start}`, logNewStorm(s, storm.start, end));
          else if (canSaveStorm(s.log, null, storm.start, end, today)) {
            doing('add a forgotten storm', `add the storm of ${storm.start} in Your cycles`, addForgottenStorm(s, storm.start, end));
          }
        }
        const logsEnd = storm.endDelay !== null && (i > 0 ? !storm.missed : first.end >= WALK_START);
        if (logsEnd && today === addDays(storm.end, storm.endDelay as number)) {
          const now = state as Onboarded;
          const index = findStormOn(now.log, storm.start, today);
          if (index === null || !canSaveStorm(now.log, index, storm.start, storm.end, today)) return;
          if (updateTarget(now) === index) doing('end the storm on Home', `end the storm of ${storm.start}`, endStormFromHome(now, storm.end));
          else doing('move a storm', `end the storm of ${storm.start} in Your cycles`, moveStorm(now, index, storm.start, storm.end));
        }
      });

      // The long-gap card in Your cycles, when it shows: half add the storm it suggests.
      const question = missedLogQuestion(state as Onboarded);
      if (question && r.uniform() < 0.3) {
        const now = state as Onboarded;
        const usual = getEffectiveAverages(now.log.history, now.log.currentCycle.periodStartDate, now.settings).periodLength;
        const end = getFittingEnd(now.log, null, question.likelyDay, undefined, usual, today);
        if (r.uniform() < 0.5) doing('answer the long-gap card', `long gap: add ${question.likelyDay} → ${end ?? 'no end'}`, addForgottenStorm(now, question.likelyDay, end));
        else doing('answer the long-gap card', 'long gap: no, it was just long', keepLongCycle(now));
      }

      const s = state as Onboarded;
      if (p.editsPast && r.uniform() < 0.05 && s.log.history.length > 0) {
        const index = r.intBetween(0, s.log.history.length - 1);
        const old = s.log.history[index];
        const shift = r.intBetween(-2, 2);
        const start = addDays(old.periodStartDate, shift);
        const end = old.periodEndDate && addDays(old.periodEndDate, shift);
        if (shift !== 0 && canSaveStorm(s.log, index, start, end, today)) {
          doing('move a storm', `move storm #${index} by ${shift} days`, moveStorm(s, index, start, end));
        }
      }
      if (r.uniform() < p.lightRainChance && canMarkLightRain(state as Onboarded) && !state.lightRainDays.includes(today)) {
        doing('mark light rain', 'mark light rain today', toggleLightRain(state));
      }
      if (shouldOfferReminders('storm', state.prefs.reminders, state.prefs.remindersOffered)) {
        doing('answer an offer', 'storm offer: turn on', answerOffer(state, 'storm', r.uniform() < 0.7));
      }
      if (r.uniform() < p.journalChance) {
        const answers = { sky: r.uniform() < 0.8 ? 0 : r.intBetween(1, 3), moods: [r.intBetween(0, MOOD_ICONS.length - 1), r.intBetween(0, MOOD_ICONS.length - 1)], notes: '' };
        doing("write today's page", "write today's page", writePage(state, answers));
        if (shouldOfferReminders('journal', state.prefs.reminders, state.prefs.remindersOffered)) {
          const turnOn = r.uniform() < 0.7;
          doing('answer an offer', `journal offer: ${turnOn ? 'turn on' : 'not now'}`, answerOffer(state, 'journal', turnOn));
          if (turnOn) doing('reminder settings', `journal every ${p.journalEvery} days`, setJournalEvery(state, p.journalEvery));
        }
      } else if (r.uniform() < 0.02) doing("rest today's page", "rest today's page", restPage(state));
      if (m % 45 === 0) doing('export', 'export a backup', exportBackup(state));
      if (r.uniform() < 0.1) doing('relaunch', 'close and reopen the app', relaunch(state));
      return runs;
    },
  };
}

