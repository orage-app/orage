// Walks a made-up person through a year, one morning at a time: they log their storms on Home as
// the person would (late, or forgetting the end, as their habits say), then every rule looks at
// what Orage shows that day. Tests only (docs/features/story-tests.md).
import { makeRandom } from '../forecastSim/people';
import { addDays } from '../dateMath';
import { addStorm, CycleLog, editStorm, findStormOn } from '../stormLog';
import { CycleSettings } from '../types';
import { seedOf, StoryPerson } from './people';

export const WALK_START = '2026-01-01'; // onboarding day
export const WALK_DAYS = 365;

export interface StoryDay {
  person: StoryPerson;
  todayISO: string;
  settings: CycleSettings;
  log: CycleLog;
  lightRainDays: string[];
  journalDates: string[];
}

export interface StoryFailure {
  rule: string;
  person: string;
  todayISO: string;
  detail: string;
  log: CycleLog;
}

export type StoryRule = (day: StoryDay) => string | null; // null: fine; else what's wrong

// Each storm's real start and end, from the person's gaps and lengths.
function realStorms(person: StoryPerson) {
  let start = addDays(WALK_START, -person.storms[0].gap);
  return person.storms.map((storm, i) => {
    if (i > 0) start = addDays(start, storm.gap);
    return { ...storm, start, end: addDays(start, storm.length - 1) };
  });
}

export function walkPerson(person: StoryPerson, rules: Record<string, StoryRule>): StoryFailure[] {
  const random = makeRandom(seedOf(person.name));
  const storms = realStorms(person);
  const first = storms[0];
  // Onboarding: the last storm's start, and its end if it's over ("Not ended yet" otherwise).
  let log: CycleLog = {
    currentCycle: { periodStartDate: first.start, ...(first.end < WALK_START ? { periodEndDate: first.end } : {}) },
    history: [],
  };
  const lightRainDays: string[] = [];
  const journalDates: string[] = [];
  const failures: StoryFailure[] = [];
  const fail = (rule: string, todayISO: string, detail: string) =>
    failures.push({ rule, person: person.name, todayISO, detail, log });

  for (let d = 0; d < WALK_DAYS; d++) {
    const todayISO = addDays(WALK_START, d);

    // The morning's logging on Home: a new storm, then any end that's due.
    storms.forEach((storm, i) => {
      if (i > 0 && !storm.missed && todayISO === addDays(storm.start, storm.startDelay)) {
        const result = addStorm(log, { periodStartDate: storm.start }, todayISO);
        if (result.ok) log = result.log;
        else fail('logging', todayISO, `adding the storm of ${storm.start} was refused: ${result.reason}`);
      }
      const logsEnd = storm.endDelay !== null && (i > 0 ? !storm.missed : first.end >= WALK_START);
      if (logsEnd && todayISO === addDays(storm.end, storm.endDelay as number)) {
        const index = findStormOn(log, storm.start, todayISO);
        if (index === null) return; // already replaced by a newer storm's logging
        const result = editStorm(log, index, { periodStartDate: storm.start, periodEndDate: storm.end }, todayISO);
        if (result.ok) log = result.log;
        else fail('logging', todayISO, `ending the storm of ${storm.start} on ${storm.end} was refused: ${result.reason}`);
      }
    });
    if (random.uniform() < person.lightRainChance) lightRainDays.push(todayISO);
    if (random.uniform() < person.journalChance) journalDates.push(todayISO);

    const day: StoryDay = { person, todayISO, settings: person.settings, log, lightRainDays, journalDates };
    for (const [name, rule] of Object.entries(rules)) {
      const problem = rule(day);
      if (problem) fail(name, todayISO, problem);
    }
  }
  return failures;
}
