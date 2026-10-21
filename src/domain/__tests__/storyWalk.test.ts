import { PAINTING_WEATHER } from '../../content/skies';
import { getEffectiveAverages } from '../cycleStats';
import { getCycleDayNumber, getCycleStatus } from '../cycleStatus';
import { addDays, daysBetween } from '../dateMath';
import { getDayStatus, getNextStorm } from '../forecast';
import { planReminders, REMINDER_COPY, ReminderPrefs } from '../reminders';
import { getDayPainting } from '../skies';
import { getDayWeather } from '../weather';
import { generateStoryPeople, STORY_KINDS } from '../storyWalk/people';
import { StoryDay, StoryFailure, StoryRule, WALK_START, walkPerson } from '../storyWalk/walk';

// Story tests (docs/features/story-tests.md): made-up people live a year, one morning at a time,
// and every day what Orage shows has to make sense. A rule is never loosened to pass: a failure
// is a finding (docs/TEST_FINDINGS.md) or a rule changed with the user.

const PEOPLE_PER_KIND = 12;

// What Home works out for today (useTodayStatus), and what the Forecast works out for the same day.
function facts({ settings, log, todayISO }: StoryDay) {
  const { currentCycle, history } = log;
  const averages = getEffectiveAverages(history, currentCycle.periodStartDate, settings);
  return {
    averages,
    homeStatus: getCycleStatus(settings, currentCycle, history, todayISO),
    next: getNextStorm(averages, currentCycle, history, todayISO),
    forecastDay: (dateISO: string) => getDayStatus(settings, currentCycle, history, dateISO, todayISO),
  };
}

// Rule 5: every screen tells the same story.
const sameStory: StoryRule = (day) => {
  const { todayISO, log, lightRainDays } = day;
  const { homeStatus, next, forecastDay } = facts(day);
  const forecastToday = forecastDay(todayISO);
  if (JSON.stringify(homeStatus) !== JSON.stringify(forecastToday.status)) {
    return `Home reads ${JSON.stringify(homeStatus)}, the Forecast ${JSON.stringify(forecastToday.status)}`;
  }
  const homeDay = getCycleDayNumber(log.currentCycle.periodStartDate, todayISO);
  if (homeDay !== forecastToday.cycleDay) return `Home says day ${homeDay}, the Forecast day ${forecastToday.cycleDay}`;
  const isLightRain = lightRainDays.includes(todayISO);
  const homeWord = PAINTING_WEATHER[getDayPainting(todayISO, homeStatus, isLightRain)].label;
  const forecastWord = getDayWeather(forecastToday.status, todayISO, isLightRain).label;
  if (homeWord !== forecastWord) return `Home's sky says "${homeWord}", the Forecast "${forecastWord}"`;
  // The storm Home announces is the first new one the Forecast shows: the days before it belong
  // to the current cycle.
  const currentStart = log.currentCycle.periodStartDate;
  for (let date = addDays(todayISO, 1); date < next.expected; date = addDays(date, 1)) {
    const { cycleStartDate } = forecastDay(date);
    if (cycleStartDate !== currentStart) return `the Forecast starts a cycle on ${cycleStartDate}, before the announced storm of ${next.expected}`;
  }
  const announced = forecastDay(next.expected);
  if (announced.status.kind !== 'period' || announced.cycleStartDate !== next.expected) {
    return `Home announces a storm on ${next.expected}, the Forecast shows ${JSON.stringify(announced.status)} there`;
  }
  return null;
};

// Rule 6: the next storm is ahead, and never straight after a storm.
const nextStormAhead: StoryRule = (day) => {
  const { todayISO, log } = day;
  const { averages, next } = facts(day);
  const { periodStartDate, periodEndDate } = log.currentCycle;
  if (next.expected <= todayISO) return `the next storm (${next.expected}) isn't after today`;
  if (periodEndDate && next.expected <= periodEndDate) return `the next storm (${next.expected}) comes before the last one ended (${periodEndDate})`;
  const usualEnd = addDays(periodStartDate, averages.periodLength - 1);
  if (!periodEndDate && todayISO > usualEnd) {
    const dry = averages.cycleLength - averages.periodLength;
    if (daysBetween(todayISO, next.expected) < dry) {
      return `a storm with no end, past its usual length: the next one (${next.expected}) comes before a dry stretch of ${dry} days`;
    }
  }
  return null;
};

const PREFS = (day: StoryDay): ReminderPrefs => ({
  enabled: { stormComing: true, stormLate: true, stormStillLogged: true, journal: true },
  journalTime: { hour: 21, minute: 0 },
  journalEvery: day.person.journalEvery,
  journalSince: WALK_START,
});

// Rule 7: the reminders booked today make sense.
const remindersMakeSense: StoryRule = (day) => {
  const { todayISO, log, settings, journalDates } = day;
  const { next } = facts(day);
  const { currentCycle, history } = log;
  const planned = planReminders({ settings, currentCycle, history, journalDates, prefs: PREFS(day), todayISO });
  const ended = !!currentCycle.periodEndDate;
  for (const r of planned) {
    if (r.date < todayISO) return `${r.kind} booked in the past (${r.date})`;
    if (r.kind === 'stormComing') {
      if (!ended) return `"before your storm" booked on ${r.date} while a storm has no end`;
      const daysBefore = r.title === REMINDER_COPY.stormComing.dayBefore.title ? 1 : 2;
      if (!next.late && addDays(r.date, daysBefore) !== next.expected) {
        return `"before your storm" on ${r.date} speaks of ${addDays(r.date, daysBefore)}, Home of ${next.expected}`;
      }
    }
    if (r.kind === 'stormLate') {
      if (!ended) return `"running late" booked while a storm has no end`;
      // On the first day Home reads "late", if the storm still hasn't come.
      const lateOn = (date: string) => getCycleStatus(settings, currentCycle, history, date).kind === 'late';
      if (!lateOn(r.date) || lateOn(addDays(r.date, -1))) return `"running late" on ${r.date}, not the first day Home reads late`;
    }
    if (r.kind === 'stormStillLogged' && ended) return `"has your storm stopped?" booked after its end was logged`;
  }
  const journal = planned.filter((r) => r.kind === 'journal').map((r) => r.date);
  for (let i = 1; i < journal.length; i++) {
    if (daysBetween(journal[i - 1], journal[i]) !== day.person.journalEvery) {
      return `journal nudges on ${journal[i - 1]} and ${journal[i]}, every ${day.person.journalEvery} days expected`;
    }
  }
  return null;
};

const RULES: Record<string, StoryRule> = {
  'rule 5, every screen tells the same story': sameStory,
  'rule 6, the next storm is ahead': nextStormAhead,
  'rule 7, reminders make sense': remindersMakeSense,
};

// The first few failures of each rule, with what was logged, so a failure can be replayed.
function report(failures: StoryFailure[]): string[] {
  const shown = new Map<string, number>();
  return failures.flatMap((f) => {
    const key = `${f.rule}`;
    const count = shown.get(key) ?? 0;
    shown.set(key, count + 1);
    if (count >= 3) return count === 3 ? [`${f.rule}: …more`] : [];
    return [`${f.rule} | ${f.person} | ${f.todayISO} | ${f.detail} | log ${JSON.stringify(f.log)}`];
  });
}

describe('story walk', () => {
  it.each(STORY_KINDS)('%s: a year of days that make sense', (kind) => {
    const failures = generateStoryPeople(kind, PEOPLE_PER_KIND).flatMap((person) => walkPerson(person, RULES));
    expect(report(failures)).toEqual([]);
  });

  it('gives the same people on every run', () => {
    expect(generateStoryPeople('irregular', 3)).toEqual(generateStoryPeople('irregular', 3));
  });

  it('logs every storm a person logs without a refusal', () => {
    const failures = STORY_KINDS.flatMap((kind) => generateStoryPeople(kind, PEOPLE_PER_KIND).flatMap((p) => walkPerson(p, {})));
    expect(report(failures)).toEqual([]);
  });
});
