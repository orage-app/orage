// Every action a person can take, picked at random among those the screens offer that morning,
// inside the screens' own bounds (docs/features/story-tests.md §5). Tests only.
import { MOOD_ICONS } from '../../content/moodIcons';
import { getEffectiveAverages } from '../cycleStats';
import { addDays, daysBetween } from '../dateMath';
import { Random } from '../forecastSim/people';
import { APPROX_START_OPTIONS, getOnboardingStartBounds } from '../onboarding';
import { JOURNAL_FREQUENCIES, REMINDER_KINDS, ReminderOffer, shouldOfferReminders } from '../reminders';
import { DateBounds, LENGTH_BOUNDS, LengthKind } from '../settings';
import { canSaveStorm, CycleLog, getEndBounds, getFittingEnd, getNoEndLabel, getStartBounds } from '../stormLog';
import {
  addForgottenStorm,
  answerOffer,
  changeablePages,
  changePage,
  changeSkyChoices,
  AppState,
  canMarkLightRain,
  deleteAllData,
  editableLengths,
  endStormFromHome,
  exportBackup,
  isOnboarded,
  keepLongCycle,
  logNewStorm,
  missedLogQuestion,
  moveJournalTime,
  moveStorm,
  Onboarded,
  onboard,
  relaunch,
  removeStorm,
  restoreBackup,
  restPage,
  setCycleVaries,
  setJournalEvery,
  Step,
  stepSettingsLength,
  switchReminder,
  toggleLightRain,
  updateTarget,
  writePage,
} from './app';

export interface Action {
  name: string;
  weight: number; // how often it's picked among those offered
  offered: (state: AppState) => boolean;
  run: (state: AppState, r: Random) => { step: Step; label: string };
}

const pick = <T>(r: Random, items: readonly T[]): T => items[r.intBetween(0, items.length - 1)];
const chance = (r: Random, p: number) => r.uniform() < p;

// A day within bounds: mostly near `near` (a storm's usual days), now and then anywhere offered.
// Null when the bounds hold no day (the clock went back before a storm).
function dayIn(r: Random, bounds: DateBounds, near: string, spread: number): string | null {
  const min = bounds.min ?? addDays(bounds.max, -365);
  if (min > bounds.max) return null;
  const lo = chance(r, 0.8) && near > min && near <= bounds.max ? near : min;
  const span = Math.max(0, daysBetween(lo, bounds.max));
  return addDays(lo, r.intBetween(0, chance(r, 0.8) ? Math.min(span, spread) : span));
}

// A start the storm form offers (index null: a new storm) and an end it offers, or none where
// "Not ended yet" / "Not logged" is allowed. Null when nothing fits in a few tries.
function stormDates(
  r: Random,
  log: CycleLog,
  index: number | null,
  today: string,
  startNear: string
): { start: string; end: string | undefined } | null {
  for (let tries = 0; tries < 20; tries++) {
    const startBounds: DateBounds = index === null ? { min: addDays(today, -365), max: today } : getStartBounds(log, index, today);
    const start = dayIn(r, startBounds, startNear, 40);
    if (start === null) return null;
    const mayHaveNoEnd = !!getNoEndLabel(log, index, start);
    const end = mayHaveNoEnd && chance(r, 0.3) ? null : dayIn(r, getEndBounds(log, index, start, today), start, 9);
    if (end === null && !mayHaveNoEnd) continue;
    if (canSaveStorm(log, index, start, end ?? undefined, today)) return { start, end: end ?? undefined };
  }
  return null;
}

const datesLabel = (dates: { start: string; end: string | undefined }) => `${dates.start} → ${dates.end ?? 'no end'}`;
const on = (state: AppState) => state as Onboarded;
const OFFERS: ReminderOffer[] = ['storm', 'journal'];
const offersShown = (s: AppState) =>
  OFFERS.filter((o) => shouldOfferReminders(o, s.prefs.reminders, s.prefs.remindersOffered));
const stormCount = (state: AppState) => (isOnboarded(state) ? state.log.history.length + 1 : 0);

export const ACTIONS: Action[] = [
  {
    name: 'onboard',
    weight: 50,
    offered: (s) => !isOnboarded(s),
    run: (s, r) => {
      const today = s.todayISO;
      const calendar = chance(r, 0.6);
      const startBounds = getOnboardingStartBounds(today);
      const start = calendar ? (dayIn(r, startBounds, addDays(today, -40), 40) as string) : '';
      const end = calendar && chance(r, 0.7) ? dayIn(r, { min: start, max: today }, start, 8) : null;
      const answers = {
        start: calendar
          ? { kind: 'calendar' as const, start, ...(end && { end }) }
          : { kind: 'rough' as const, daysAgo: pick(r, APPROX_START_OPTIONS).daysAgo },
        stormLength: r.intBetween(LENGTH_BOUNDS.storm.min, LENGTH_BOUNDS.storm.max),
        cycleLength: chance(r, 0.8) ? r.intBetween(21, 40) : r.intBetween(LENGTH_BOUNDS.cycle.min, LENGTH_BOUNDS.cycle.max),
        cycleVaries: chance(r, 0.2),
      };
      return { step: onboard(s, answers), label: `onboard ${JSON.stringify(answers)}` };
    },
  },
  {
    name: 'restore on Welcome',
    weight: 5,
    offered: (s) => !isOnboarded(s) && s.files.length > 0,
    run: (s, r) => {
      const i = r.intBetween(0, s.files.length - 1);
      return { step: restoreBackup(s, i), label: `restore backup #${i} on Welcome` };
    },
  },
  {
    name: 'log a new storm on Home',
    weight: 6,
    offered: (s) => isOnboarded(s) && updateTarget(s) === null,
    run: (s, r) => {
      const dates = stormDates(r, on(s).log, null, s.todayISO, addDays(s.todayISO, -3));
      if (!dates) return { step: { state: s }, label: 'log a new storm: no day offered' };
      return { step: logNewStorm(s, dates.start, dates.end), label: `log a new storm ${datesLabel(dates)}` };
    },
  },
  {
    name: 'end the storm on Home',
    weight: 6,
    offered: (s) => isOnboarded(s) && updateTarget(s) !== null,
    run: (s, r) => {
      const { log, todayISO } = on(s);
      const index = updateTarget(on(s)) as number;
      const start = log.currentCycle.periodStartDate;
      const picked = chance(r, 0.15) ? null : dayIn(r, getEndBounds(log, index, start, todayISO), addDays(start, 2), 6);
      const end = picked ?? undefined;
      // Save stays disabled when nothing fits (the clock went back before the storm): "Not now".
      if (!canSaveStorm(log, index, start, end, todayISO)) return { step: { state: s }, label: 'end the storm: nothing to save' };
      return { step: endStormFromHome(s, end), label: `end the storm of ${start} on ${end ?? 'not ended yet'}` };
    },
  },
  {
    name: 'mark light rain',
    weight: 3,
    offered: (s) => isOnboarded(s) && canMarkLightRain(s),
    run: (s) => ({ step: toggleLightRain(s), label: 'toggle light rain today' }),
  },
  {
    name: 'add a forgotten storm',
    weight: 2,
    offered: isOnboarded,
    run: (s, r) => {
      const dates = stormDates(r, on(s).log, null, s.todayISO, addDays(s.todayISO, -90));
      if (!dates) return { step: { state: s }, label: 'add a storm: no day offered' };
      return { step: addForgottenStorm(s, dates.start, dates.end), label: `add a storm ${datesLabel(dates)}` };
    },
  },
  {
    name: 'move a storm',
    weight: 2,
    offered: isOnboarded,
    run: (s, r) => {
      const { log, todayISO } = on(s);
      const index = r.intBetween(0, log.history.length);
      const old = [...log.history, log.currentCycle][index];
      const dates = stormDates(r, log, index, todayISO, addDays(old.periodStartDate, -3));
      if (!dates) return { step: { state: s }, label: `move storm #${index}: no day offered` };
      return { step: moveStorm(s, index, dates.start, dates.end), label: `move storm #${index} to ${datesLabel(dates)}` };
    },
  },
  {
    name: 'delete a storm',
    weight: 1,
    offered: (s) => stormCount(s) > 1,
    run: (s, r) => {
      const index = r.intBetween(0, on(s).log.history.length);
      return { step: removeStorm(s, index), label: `delete storm #${index}` };
    },
  },
  {
    name: 'answer the long-gap card',
    weight: 3,
    offered: (s) => isOnboarded(s) && missedLogQuestion(s) !== null,
    run: (s, r) => {
      const question = missedLogQuestion(on(s));
      if (!question || chance(r, 0.5)) return { step: keepLongCycle(s), label: 'long gap: no, it was just long' };
      // Add opens the storm form on the likely day, with the usual length (StormForm's fitting end).
      const { log, todayISO, settings } = on(s);
      const usual = getEffectiveAverages(log.history, log.currentCycle.periodStartDate, settings).periodLength;
      const start = question.likelyDay;
      const end = getFittingEnd(log, null, start, undefined, usual, todayISO);
      return { step: addForgottenStorm(s, start, end), label: `long gap: add ${start} → ${end ?? 'no end'}` };
    },
  },
  {
    name: 'change a length in Settings',
    weight: 2,
    offered: (s) => isOnboarded(s) && (editableLengths(s).storm || editableLengths(s).cycle),
    run: (s, r) => {
      const editable = editableLengths(on(s));
      const kinds = (['storm', 'cycle'] as LengthKind[]).filter((k) => editable[k]);
      const kind = pick(r, kinds);
      if (kind === 'cycle' && chance(r, 0.15)) return { step: setCycleVaries(s), label: 'Settings: it varies a lot' };
      const direction = chance(r, 0.5) ? 1 : -1;
      return { step: stepSettingsLength(s, kind, direction), label: `Settings: ${kind} ${direction > 0 ? '+' : '−'}` };
    },
  },
  {
    name: 'reminder settings',
    weight: 2,
    offered: isOnboarded,
    run: (s, r) => {
      const what = r.intBetween(0, 2);
      if (what === 0) {
        const kind = pick(r, REMINDER_KINDS);
        const turnOn = chance(r, 0.7);
        return { step: switchReminder(s, kind, turnOn), label: `switch ${kind} ${turnOn ? 'on' : 'off'}` };
      }
      if (what === 1) {
        const every = pick(r, JOURNAL_FREQUENCIES);
        return { step: setJournalEvery(s, every), label: `journal every ${every} days` };
      }
      const steps = pick(r, [-4, -1, 1, 2, 6]);
      return { step: moveJournalTime(s, steps), label: `journal time ${steps > 0 ? '+' : ''}${steps * 30} min` };
    },
  },
  {
    name: 'answer an offer',
    weight: 2,
    offered: (s) => isOnboarded(s) && offersShown(s).length > 0,
    run: (s, r) => {
      const offer = pick(r, offersShown(s));
      const turnOn = chance(r, 0.6);
      return { step: answerOffer(s, offer, turnOn), label: `${offer} offer: ${turnOn ? 'turn on' : 'not now'}` };
    },
  },
  {
    name: "write today's page",
    weight: 8,
    offered: (s) => isOnboarded(s) && !s.logsByDate[s.todayISO],
    run: (s, r) => {
      const answers = {
        sky: chance(r, 0.7) ? 0 : r.intBetween(1, 3),
        moods: Array.from({ length: r.intBetween(0, 4) }, () => r.intBetween(0, MOOD_ICONS.length - 1)),
        notes: chance(r, 0.5) ? 'A few words.' : '',
      };
      return { step: writePage(s, answers), label: `write today's page ${JSON.stringify(answers)}` };
    },
  },
  {
    name: "change today's page",
    weight: 3,
    offered: (s) => isOnboarded(s) && changeablePages(s).length > 0,
    run: (s, r) => {
      const state = s as Onboarded;
      const date = pick(r, changeablePages(state));
      const answers = {
        sky: chance(r, 0.6) ? 0 : r.intBetween(0, changeSkyChoices(state, date).length - 1),
        moods: Array.from({ length: r.intBetween(0, 4) }, () => r.intBetween(0, MOOD_ICONS.length - 1)),
        notes: chance(r, 0.5) ? 'Changed my mind.' : '',
      };
      return { step: changePage(s, date, answers), label: `change the page of ${date} ${JSON.stringify(answers)}` };
    },
  },
  {
    name: "rest today's page",
    weight: 2,
    offered: (s) => isOnboarded(s) && !s.logsByDate[s.todayISO],
    run: (s) => ({ step: restPage(s), label: "rest today's page" }),
  },
  {
    name: 'export',
    weight: 1,
    offered: isOnboarded,
    run: (s) => ({ step: exportBackup(s), label: 'export a backup' }),
  },
  {
    name: 'restore in Settings',
    weight: 1,
    offered: (s) => isOnboarded(s) && s.files.length > 0,
    run: (s, r) => {
      const i = r.intBetween(0, s.files.length - 1);
      return { step: restoreBackup(s, i), label: `restore backup #${i} in Settings` };
    },
  },
  {
    name: 'delete my data',
    weight: 0.3,
    offered: isOnboarded,
    run: (s) => ({ step: deleteAllData(s), label: 'delete my data' }),
  },
  {
    name: 'relaunch',
    weight: 2,
    offered: () => true,
    run: (s) => ({ step: relaunch(s), label: 'close and reopen the app' }),
  },
];

// The clock between actions: mostly the next morning, sometimes weeks later, now and then back.
export function clockMove(r: Random): number {
  const roll = r.uniform();
  if (roll < 0.9) return 1;
  if (roll < 0.97) return r.intBetween(2, 60);
  return -r.intBetween(1, 30);
}

// One action among those offered, by weight.
export function pickAction(state: AppState, r: Random): Action {
  const offered = ACTIONS.filter((a) => a.offered(state));
  const total = offered.reduce((sum, a) => sum + a.weight, 0);
  let roll = r.uniform() * total;
  for (const action of offered) {
    roll -= action.weight;
    if (roll < 0) return action;
  }
  return offered[offered.length - 1];
}

