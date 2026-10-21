import { PAINTING_STAGES, PAINTING_WEATHER, PaintingId, SkyStage } from '../../content/skies';
import { getEffectiveAverages } from '../cycleStats';
import { CycleStatus, getCycleDayNumber, getCycleStatus } from '../cycleStatus';
import { addDays, daysBetween } from '../dateMath';
import { getDayStatus, getNextStorm } from '../forecast';
import { planReminders, REMINDER_COPY, ReminderPrefs } from '../reminders';
import { getDayPainting, LIGHT_RAIN_PAINTING } from '../skies';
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


// The sky a day shows (Home's for today, the Forecast's for any day), and where it sits in a storm.
const skyOf = (day: StoryDay, dateISO: string, status: CycleStatus) =>
  getDayPainting(dateISO, status, day.lightRainDays.includes(dateISO));
const has = (painting: PaintingId, ...stages: SkyStage[]) => PAINTING_STAGES[painting].some((s) => stages.includes(s));
const STORM_RANK: Partial<Record<SkyStage, number>> = { peak: 4, rain: 3, easing: 2, clearing: 1 };
const rankOf = (painting: PaintingId) => Math.max(-1, ...PAINTING_STAGES[painting].map((s) => STORM_RANK[s] ?? -1));
const word = (painting: PaintingId) => `"${PAINTING_WEATHER[painting].label}"`;
const GALE: PaintingId = 'day-05-b';

// Open findings a failure belongs to (docs/TEST_FINDINGS.md), written into its detail as [E..]:
// they don't fail the walk while open; the known-findings test says when one is gone.
const tag = (id: string | null) => (id ? ` [${id}]` : '');

// Rule 1: a storm's words never go back, and its last day eases (E29).
const stormEases: StoryRule = (day) => {
  const { todayISO, log } = day;
  const { homeStatus, forecastDay } = facts(day);
  const currentStart = log.currentCycle.periodStartDate;
  if (homeStatus.kind === 'period') {
    const sky = skyOf(day, todayISO, homeStatus);
    if (rankOf(sky) < 0) {
      return `storm day ${homeStatus.dayOfPeriod} shows ${word(sky)}, not a storm sky${tag(sky === LIGHT_RAIN_PAINTING ? 'E27' : null)}`;
    }
    const yesterday = forecastDay(addDays(todayISO, -1));
    if (homeStatus.dayOfPeriod >= 3 && yesterday.status.kind === 'period' && yesterday.cycleStartDate === currentStart) {
      const before = skyOf(day, addDays(todayISO, -1), yesterday.status);
      if (rankOf(sky) > rankOf(before)) {
        const finding =
          homeStatus.dayOfPeriod > 5 ? 'E21' : before === GALE ? 'E28' : before === LIGHT_RAIN_PAINTING ? 'E27' : null;
        return `storm day ${homeStatus.dayOfPeriod} goes back from ${word(before)} to ${word(sky)}${tag(finding)}`;
      }
    }
  }
  const end = log.currentCycle.periodEndDate;
  if (end && end <= todayISO && daysBetween(end, todayISO) < 7) {
    const last = forecastDay(end);
    if (last.status.kind === 'period') {
      const sky = skyOf(day, end, last.status);
      if (!has(sky, 'easing', 'clearing')) {
        const finding = sky === LIGHT_RAIN_PAINTING ? 'E27' : last.status.referenceDay < 5 ? 'E29' : null;
        return `the storm's last day (${end}, day ${last.status.dayOfPeriod}) shows ${word(sky)}, not an easing sky${tag(finding)}`;
      }
    }
  }
  return null;
};

// Rule 2: no rain without a storm.
const noRainWithoutStorm: StoryRule = (day) => {
  const { todayISO, lightRainDays } = day;
  const { homeStatus } = facts(day);
  if (homeStatus.kind === 'period' || lightRainDays.includes(todayISO)) return null;
  const sky = skyOf(day, todayISO, homeStatus);
  if (!has(sky, 'peak', 'rain', 'easing', 'lightRain')) return null;
  const finding = sky === LIGHT_RAIN_PAINTING ? 'E27' : homeStatus.kind === 'late' && has(sky, 'peak') ? 'E22' : null;
  return `no storm logged, yet the sky is ${word(sky)} (${homeStatus.kind})${tag(finding)}`;
};

// Rule 3: the light rain painting only on a day the person marked.
const lightRainWhenMarked: StoryRule = (day) => {
  const { todayISO, lightRainDays } = day;
  const { homeStatus } = facts(day);
  const sky = skyOf(day, todayISO, homeStatus);
  if (!has(sky, 'lightRain') || lightRainDays.includes(todayISO)) return null;
  return `${word(sky)} on a day not marked light rain (${homeStatus.kind})${tag('E27')}`;
};

// Rule 4: a gathering sky only in the last days before a storm, or while it's late (or, for a
// sky that also clears, in the days just after one).
const GATHERING_DAYS = 5;
const CLEARING_DAYS = 2;
const gatheringBeforeStorm: StoryRule = (day) => {
  const { todayISO, log } = day;
  const { homeStatus, next, averages } = facts(day);
  if (homeStatus.kind === 'period') return null;
  const sky = skyOf(day, todayISO, homeStatus);
  if (!has(sky, 'gathering')) return null;
  if (homeStatus.kind === 'late' || daysBetween(todayISO, next.expected) <= GATHERING_DAYS) return null;
  const { periodStartDate, periodEndDate } = log.currentCycle;
  const stormEnd = periodEndDate ?? addDays(periodStartDate, averages.periodLength - 1);
  if (has(sky, 'clearing') && daysBetween(stormEnd, todayISO) <= CLEARING_DAYS) return null;
  return `a gathering sky ${word(sky)} ${daysBetween(todayISO, next.expected)} days before the next storm`;
};

const RULES: Record<string, StoryRule> = {
  'rule 1, a storm eases': stormEases,
  'rule 2, no rain without a storm': noRainWithoutStorm,
  'rule 3, light rain when marked': lightRainWhenMarked,
  'rule 4, gathering before a storm': gatheringBeforeStorm,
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

// The open findings the walk still finds (docs/TEST_FINDINGS.md): take one out with its fix.
const KNOWN_FINDINGS = ['E21', 'E22', 'E27', 'E28', 'E29'];
const findingOf = (f: StoryFailure) => /\[(E\d+)\]$/.exec(f.detail)?.[1] ?? null;

// Each kind walked once, every rule on.
const walks = new Map<string, StoryFailure[]>();
const walkKind = (kind: (typeof STORY_KINDS)[number]) => {
  if (!walks.has(kind)) walks.set(kind, generateStoryPeople(kind, PEOPLE_PER_KIND).flatMap((p) => walkPerson(p, RULES)));
  return walks.get(kind) as StoryFailure[];
};

// STORY_REPORT=1 npx jest storyWalk prints how many days each rule and finding caught.
if (process.env.STORY_REPORT) {
  const counts = new Map<string, number>();
  for (const kind of STORY_KINDS) {
    for (const f of walkKind(kind)) {
      const key = `${kind} | ${f.rule} | ${findingOf(f) ?? 'new'}`;
      counts.set(key, (counts.get(key) ?? 0) + 1);
    }
  }
  console.log([...counts].map(([key, n]) => `${key} | ${n} days`).join('\n'));
}

describe('story walk', () => {
  it.each(STORY_KINDS)('%s: a year of days that make sense', (kind) => {
    expect(report(walkKind(kind).filter((f) => !findingOf(f)))).toEqual([]);
  });

  it('still finds each open finding, and only those', () => {
    const found = new Set(STORY_KINDS.flatMap((kind) => walkKind(kind).map(findingOf)).filter((id): id is string => !!id));
    expect([...found].sort()).toEqual(KNOWN_FINDINGS);
  });

  it('gives the same people on every run', () => {
    expect(generateStoryPeople('irregular', 3)).toEqual(generateStoryPeople('irregular', 3));
  });

  it('logs every storm a person logs without a refusal', () => {
    const failures = STORY_KINDS.flatMap((kind) => generateStoryPeople(kind, PEOPLE_PER_KIND).flatMap((p) => walkPerson(p, {})));
    expect(report(failures)).toEqual([]);
  });
});
