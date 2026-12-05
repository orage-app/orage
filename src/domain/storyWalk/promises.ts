// One check per promise of docs/features/story-tests.md §3, reading what the screens show
// (screens.ts). A check returns what's wrong (nothing when the promise holds). Tests only.
import { MOOD_ICONS } from '../../content/moodIcons';
import { PAINTING_STAGES, PAINTING_WEATHER, PaintingId, SkyStage } from '../../content/skies';
import { clinicalWordsFor } from '../clinicalWords';
import { getLanguage, t } from '../../i18n';
import { readBackup } from '../backup';
import { addDays, daysBetween } from '../dateMath';
import { getDayStatus, getStatusPhase } from '../forecast';
import { getJournalReminderText, REMINDER_COPY } from '../reminders';
import { LIGHT_RAIN_PAINTING } from '../skies';
import {
  canAddStormOn,
  getEndBounds,
  getNoEndLabel,
  getStartBounds,
  isValidCycleLog,
} from '../stormLog';
import { CycleRecord, DayLog } from '../types';
import { AppState, changeSkyChoices, missedLogQuestion, Onboarded, skyChoices } from './app';
import { ForecastDayView, learnedCounts, readScreens, Screens } from './screens';

export interface Failure {
  promise: string; // its id in §3, e.g. "D3"
  date: string; // the day it's about
  detail: string;
  painting?: PaintingId; // the sky it's about, for matching known findings (known.ts)
  before?: PaintingId; // the day before's sky, when the failure is about the step between them
  status?: ForecastDayView['day']['status'];
  beforeStatus?: ForecastDayView['day']['status'];
  part?: 'goes back' | 'last day' | 'overdue'; // which part of a promise failed
}

export interface Morning {
  state: Onboarded;
  screens: Screens;
  full: boolean; // the calendar's whole reach (and the heavier checks)
}

export interface MorningContext {
  now: Morning;
  prev: Morning | null; // the last morning checked, if the app was onboarded then
  sameData: boolean; // nothing that changes a status was changed since prev (log and settings)
  maxToday: string; // the furthest day the clock has reached
  endsGiven: Set<string>; // "start|end" of every end the person logged (or onboarding estimated)
}

type Check = (c: MorningContext) => Failure[];

const fail = (promise: string, date: string, detail: string, extra: Partial<Failure> = {}): Failure => ({
  promise,
  date,
  detail,
  ...extra,
});

const stormsOf = (s: Onboarded): CycleRecord[] => [...s.log.history, s.log.currentCycle];
const stages = (p: PaintingId) => PAINTING_STAGES[p];
const has = (p: PaintingId, ...wanted: SkyStage[]) => stages(p).some((s) => wanted.includes(s));
const word = (p: PaintingId) => `"${PAINTING_WEATHER[p].label}"`;
const isStorm = (d: ForecastDayView) => d.day.status.kind === 'period';

// Consecutive Forecast days that belong to the same cycle.
function* pairs(days: ForecastDayView[]) {
  for (let i = 1; i < days.length; i++) yield [days[i - 1], days[i]] as const;
}

// ---- A. Storm log ----

const A1: Check = ({ now, maxToday }) => {
  const { state } = now;
  const out: Failure[] = [];
  if (!isValidCycleLog(state.log)) out.push(fail('A1', state.todayISO, `log out of order: ${JSON.stringify(state.log)}`));
  for (const storm of stormsOf(state)) {
    const last = storm.periodEndDate ?? storm.periodStartDate;
    if (last > maxToday) out.push(fail('A1', last, `a storm reaches ${last}, after every day the clock reached (${maxToday})`));
  }
  return out;
};

const A3: Check = ({ now, endsGiven }) =>
  stormsOf(now.state)
    .filter((s) => s.periodEndDate && !endsGiven.has(`${s.periodStartDate}|${s.periodEndDate}`))
    .map((s) => fail('A3', s.periodStartDate, `the storm of ${s.periodStartDate} has an end nobody logged (${s.periodEndDate})`));

const A4: Check = ({ now }) => {
  const storms = stormsOf(now.state);
  return storms.flatMap((storm, i) => {
    const label = getNoEndLabel(now.state.log, i, storm.periodStartDate);
    const latest = i === storms.length - 1;
    const want = latest ? 'notEnded' : storm.periodEndDate ? undefined : 'notLogged';
    return label === want ? [] : [fail('A4', storm.periodStartDate, `storm #${i} offers "${label}", expected "${want}"`)];
  });
};

// Journal pages and light rain never change a status, the forecast or a storm reminder (also C7, E1).
const A7: Check = ({ now }) => {
  if (!now.full) return [];
  const bare = readScreens({ ...now.state, logsByDate: {}, lightRainDays: [] }, true);
  const out: Failure[] = [];
  const { screens } = now;
  if (JSON.stringify(bare.status) !== JSON.stringify(screens.status) || JSON.stringify(bare.next) !== JSON.stringify(screens.next)) {
    out.push(fail('A7', screens.todayISO, 'pages or light rain change today or the next storm'));
  }
  bare.forecast.forEach((d, i) => {
    if (JSON.stringify(d.day) !== JSON.stringify(screens.forecast[i].day)) {
      out.push(fail('A7', d.date, 'pages or light rain change this day in the Forecast'));
    }
  });
  const storm = (rs: Screens['allReminders']) => JSON.stringify(rs.filter((r) => r.kind !== 'journal'));
  if (storm(bare.allReminders) !== storm(screens.allReminders)) out.push(fail('A7', screens.todayISO, 'pages or light rain change a storm reminder'));
  return out;
};

// ---- B. Days and seasons ----

const PHASE_ORDER = ['menstrual', 'follicular', 'ovulation', 'luteal', 'late'];

const B1: Check = ({ now }) => {
  const out: Failure[] = [];
  for (const d of now.screens.forecast) {
    if (d.day.cycleDay < 1) out.push(fail('B1', d.date, `cycle day ${d.day.cycleDay}`));
    if (d.day.cycleDay === 1 && !isStorm(d)) out.push(fail('B1', d.date, 'a cycle starts on a day that is not a storm'));
  }
  for (const [a, b] of pairs(now.screens.forecast)) {
    const same = a.day.cycleStartDate === b.day.cycleStartDate;
    if (same && b.day.cycleDay !== a.day.cycleDay + 1) out.push(fail('B1', b.date, `day ${a.day.cycleDay} then day ${b.day.cycleDay}`));
    if (!same && (b.day.cycleDay !== 1 || b.day.cycleStartDate !== b.date)) {
      out.push(fail('B1', b.date, `a new cycle starts on day ${b.day.cycleDay} (${b.day.cycleStartDate})`));
    }
  }
  return out;
};

const B2: Check = ({ now }) => {
  const { state, screens } = now;
  const byDate = new Map(screens.forecast.map((d) => [d.date, d]));
  const storms = stormsOf(state);
  const out: Failure[] = [];
  storms.forEach((storm, i) => {
    const end = storm.periodEndDate ?? (i === storms.length - 1 ? state.todayISO : undefined);
    if (!end) return;
    for (let date = storm.periodStartDate; date <= end; date = addDays(date, 1)) {
      const d = byDate.get(date);
      if (d && !isStorm(d)) out.push(fail('B2', date, `a logged storm day (${storm.periodStartDate} → ${end}) reads ${d.phase}`));
    }
    const after = byDate.get(addDays(end, 1));
    const nextStart = storms[i + 1]?.periodStartDate;
    if (storm.periodEndDate && after && after.date !== nextStart && isStorm(after) && after.day.cycleStartDate === storm.periodStartDate) {
      out.push(fail('B2', after.date, `the day after the storm's logged end still reads storm`));
    }
  });
  if (state.todayISO === state.log.currentCycle.periodEndDate && screens.status.kind !== 'period') {
    out.push(fail('B2', state.todayISO, "Home doesn't read storm on the storm's last day"));
  }
  return out;
};

const B3: Check = ({ now }) => {
  const out: Failure[] = [];
  for (const [a, b] of pairs(now.screens.forecast)) {
    if (a.day.cycleStartDate !== b.day.cycleStartDate) continue;
    const step = PHASE_ORDER.indexOf(b.phase) - PHASE_ORDER.indexOf(a.phase);
    if (step !== 0 && step !== 1) out.push(fail('B3', b.date, `${a.phase} then ${b.phase}`));
  }
  return out;
};

// Seasons of a cycle with `after` days after its storm: autumn 12 and summer 3, spring the rest
// from 17 dry days on; shorter, each at least one day (with fewer than 3 dry days, the first ones).
function seasonsFit(after: number, counts: Record<string, number>): boolean {
  const { follicular = 0, ovulation = 0, luteal = 0 } = counts;
  if (follicular + ovulation + luteal !== after) return false;
  if (after >= 17) return follicular === after - 15 && ovulation === 3 && luteal === 12;
  if (after < 3) return [follicular, ovulation, luteal].every((n, i) => n === (i < after ? 1 : 0));
  return follicular >= 1 && ovulation >= 1 && luteal >= 1;
}

// The whole cycles of the Forecast that start on or after `from` (projected ones).
function wholeCycles(days: ForecastDayView[], from: string): ForecastDayView[][] {
  const cycles: ForecastDayView[][] = [];
  let current: ForecastDayView[] | null = null;
  for (const d of days) {
    if (d.day.cycleDay === 1) {
      if (current) cycles.push(current);
      current = d.date >= from ? [d] : null;
    } else current?.push(d);
  }
  return cycles; // the last, cut by the reach, is left out
}

const B4: Check = ({ now }) => {
  const { screens } = now;
  return wholeCycles(screens.forecast, screens.next.expected).flatMap((cycle) => {
    const counts: Record<string, number> = {};
    for (const d of cycle) counts[d.phase] = (counts[d.phase] ?? 0) + 1;
    const after = cycle.length - (counts.menstrual ?? 0);
    return seasonsFit(after, counts) ? [] : [fail('B4', cycle[0].date, `seasons ${JSON.stringify(counts)} over ${cycle.length} days`)];
  });
};

const B5: Check = ({ now }) => {
  const { screens, state } = now;
  const n = screens.settings.dayNumber;
  const L = screens.averages.cycleLength;
  const out: Failure[] = [];
  const wanted = n <= L ? t('cycle.dayNofM', { day: n, length: L }) : t('cycle.dayN', { day: n });
  if (screens.season.dayText !== wanted) out.push(fail('B5', state.todayISO, `"${screens.season.dayText}", expected "${wanted}"`));
  if (!screens.home.subtitle.endsWith(wanted)) out.push(fail('B5', state.todayISO, `Home's subtitle "${screens.home.subtitle}"`));
  const today = screens.forecast.find((d) => d.date === state.todayISO);
  if (today && today.day.cycleDay !== n) out.push(fail('B5', state.todayISO, `Home says day ${n}, the Forecast day ${today.day.cycleDay}`));
  return out;
};

const B6: Check = ({ now }) => {
  const { state, screens } = now;
  if (state.todayISO >= state.log.currentCycle.periodStartDate) return [];
  const s = screens.status;
  return s.kind === 'period' && s.dayOfPeriod === 1 ? [] : [fail('B6', state.todayISO, `before the storm's start, today reads ${JSON.stringify(s)}`)];
};

const STAGE_ORDER = ['early', 'mid', 'late'];
const B7: Check = ({ now }) => {
  const out: Failure[] = [];
  for (const [a, b] of pairs(now.screens.forecast)) {
    const sa = a.day.status;
    const sb = b.day.status;
    if (sa.kind !== 'cycle' || sb.kind !== 'cycle' || sa.phase !== sb.phase || a.day.cycleStartDate !== b.day.cycleStartDate) continue;
    if (STAGE_ORDER.indexOf(sb.stage) < STAGE_ORDER.indexOf(sa.stage)) out.push(fail('B7', b.date, `${sa.stage} then ${sb.stage}`));
  }
  return out;
};

const B8: Check = ({ now, prev, sameData }) => {
  const { screens, state } = now;
  const today = state.todayISO;
  const late = screens.status.kind === 'late';
  const out: Failure[] = [];
  if (late !== screens.next.late) out.push(fail('B8', today, `today reads ${screens.status.kind}, the next storm late: ${screens.next.late}`));
  if (late !== (screens.home.title === t('phase.label.late'))) out.push(fail('B8', today, `late ${late}, title "${screens.home.title}"`));
  if (late && !screens.home.subtitle.startsWith(t('phase.label.luteal'))) out.push(fail('B8', today, `late, subtitle "${screens.home.subtitle}"`));
  if (late && !state.log.currentCycle.periodEndDate) out.push(fail('B8', today, 'late while a storm has no end'));
  if (!late && screens.status.kind !== 'period' && today > screens.next.latest) {
    out.push(fail('B8', today, `not late, yet past the range (${screens.next.latest})`));
  }
  // The countdown ends on "today" before "late" (§9: in ~3 days, ~2 days, tomorrow, today, late; a
  // day marked light rain says so instead).
  if (late && prev && sameData && prev.state.todayISO === addDays(today, -1) && prev.screens.status.kind === 'cycle') {
    const said = prev.screens.home.banner.message;
    if (said !== t('banner.stormToday') && said !== t('banner.lightRainToday')) {
      out.push(fail('B8', today, `late from today, but yesterday Home said "${prev.screens.home.banner.message}"`));
    }
  }
  return out;
};

// ---- C. Forecast ----

// C1 (and B9): the next storm is ahead, after the last end, and after a storm that ran long (end
// logged or not) at least 17 dry days come first, or the person's usual dry stretch when shorter
// (docs/features/forecast.md §15; written out here, not read from the app).
const C1: Check = ({ now }) => {
  const { screens, state } = now;
  const { periodStartDate, periodEndDate } = state.log.currentCycle;
  const today = state.todayISO;
  const next = screens.next.expected;
  const out: Failure[] = [];
  if (next <= today) out.push(fail('C1', today, `the next storm (${next}) isn't after today`));
  if (periodEndDate && next <= periodEndDate) out.push(fail('C1', today, `the next storm (${next}) before the last end (${periodEndDate})`));
  const { cycleLength, periodLength } = screens.averages;
  if (periodStartDate <= today && !screens.next.late) {
    const usualEnd = addDays(periodStartDate, periodLength - 1);
    const lastDay = periodEndDate ?? (today > usualEnd ? today : usualEnd);
    const dry = Math.max(1, Math.min(17, cycleLength - periodLength));
    if (daysBetween(lastDay, next) - 1 < dry) {
      out.push(fail('B9', today, `the next storm (${next}) leaves ${daysBetween(lastDay, next) - 1} dry days after the storm's last day (${lastDay}), not ${dry}`));
    }
  }
  return out;
};

// C2: the storm Home announces is the Forecast's next storm start, nothing new before it.
const C2: Check = ({ now }) => {
  const { screens, state } = now;
  const start = state.log.currentCycle.periodStartDate;
  const out: Failure[] = [];
  for (const d of screens.forecast) {
    if (d.date <= state.todayISO || d.date >= screens.next.expected) continue;
    if (d.day.cycleStartDate !== start) {
      out.push(fail('C2', d.date, `a cycle starts on ${d.day.cycleStartDate}, before the announced ${screens.next.expected}`));
      break;
    }
  }
  const announced = screens.forecast.find((d) => d.date === screens.next.expected);
  if (announced && (!isStorm(announced) || announced.day.cycleStartDate !== announced.date)) {
    out.push(fail('C2', announced.date, `Home announces a storm here, the Forecast shows ${announced.phase}`));
  }
  return out;
};

const C3: Check = ({ now }) => {
  const { screens } = now;
  const { cycleLength, periodLength } = screens.averages;
  return wholeCycles(screens.forecast, screens.next.expected).flatMap((cycle) => {
    const storm = cycle.filter(isStorm).length;
    return cycle.length === cycleLength && storm === Math.min(periodLength, cycleLength)
      ? []
      : [fail('C3', cycle[0].date, `a projected cycle of ${cycle.length} days with ${storm} storm days (usual ${cycleLength} / ${periodLength})`)];
  });
};

const C4: Check = ({ now }) => {
  if (!now.full) return [];
  const { state, screens } = now;
  const today = state.todayISO;
  const storms = stormsOf(state);
  const firstStart = storms[0].periodStartDate;
  const stormDay = new Set<string>();
  storms.forEach((s, i) => {
    const nextStart = storms[i + 1]?.periodStartDate;
    const estimate = addDays(s.periodStartDate, screens.averages.periodLength - 1);
    let end = s.periodEndDate ?? (i === storms.length - 1 ? today : estimate);
    if (nextStart && end >= nextStart) end = addDays(nextStart, -1);
    for (let d = s.periodStartDate; d <= end; d = addDays(d, 1)) stormDay.add(d);
  });
  const out: Failure[] = [];
  for (const d of screens.forecast) {
    if (d.date >= today) break;
    if (d.date < firstStart) {
      if (!d.day.isEstimated) out.push(fail('C4', d.date, 'a day before the first logged storm not marked estimated'));
      continue;
    }
    if (d.day.isEstimated) out.push(fail('C4', d.date, 'a logged day marked estimated'));
    if (stormDay.has(d.date) !== isStorm(d)) {
      out.push(fail('C4', d.date, `the past shows ${d.phase}, the log says ${stormDay.has(d.date) ? 'storm' : 'no storm'}`));
    }
  }
  return out;
};

const C5: Check = ({ now, prev, sameData }) => {
  if (!prev || !sameData || prev.state.todayISO >= now.state.todayISO) return [];
  const before = prev.screens.next;
  const after = now.screens.next;
  return after.expected < before.expected
    ? [fail('C5', now.state.todayISO, `with nothing logged, the next storm moved from ${before.expected} to ${after.expected}`)]
    : [];
};

const C6: Check = ({ now }) => {
  const { earliest, expected, latest } = now.screens.next;
  return earliest <= expected && expected <= latest
    ? []
    : [fail('C6', now.state.todayISO, `range ${earliest} … ${expected} … ${latest}`)];
};

const C8: Check = ({ now }) => {
  const learned = learnedCounts(now.state).cycles >= 3;
  return learned === now.screens.averages.isFromHistory
    ? []
    : [fail('C8', now.state.todayISO, `${learnedCounts(now.state).cycles} cycles logged, history leads: ${now.screens.averages.isFromHistory}`)];
};

// ---- D. Skies and words ----

const D1: Check = ({ now }) => {
  const out: Failure[] = now.screens.forecast
    .filter((d) => d.word !== PAINTING_WEATHER[d.painting].label)
    .map((d) => fail('D1', d.date, `the word "${d.word}" isn't its painting's ${word(d.painting)}`));
  if (now.screens.home.word !== PAINTING_WEATHER[now.screens.home.painting].label) out.push(fail('D1', now.state.todayISO, "Home's word isn't its painting's"));
  return out;
};

const D2: Check = ({ now, prev }) => {
  if (!prev) return [];
  const before = new Map(prev.screens.forecast.map((d) => [d.date, d]));
  return now.screens.forecast.flatMap((d) => {
    const b = before.get(d.date);
    if (!b || b.lightRain !== d.lightRain || JSON.stringify(b.day.status) !== JSON.stringify(d.day.status)) return [];
    return b.painting === d.painting ? [] : [fail('D2', d.date, `same day, same status, ${word(b.painting)} then ${word(d.painting)}`)];
  });
};

const STORM_RANK: Partial<Record<SkyStage, number>> = { peak: 4, rain: 3, easing: 2, clearing: 1 };
const rankOf = (p: PaintingId) => Math.max(-1, ...stages(p).map((s) => STORM_RANK[s] ?? -1));

// A storm's skies never go back from day 3; its last day eases; past its usual length with no end,
// easing skies.
const D3: Check = ({ now }) => {
  const out: Failure[] = [];
  const days = now.screens.forecast;
  for (let i = 0; i < days.length; i++) {
    const d = days[i];
    if (!isStorm(d) || d.day.status.kind !== 'period') continue;
    const extra = { painting: d.painting, status: d.day.status };
    const prevDay = days[i - 1];
    const nextDay = days[i + 1];
    if (d.day.status.dayOfPeriod >= 3 && prevDay && isStorm(prevDay) && prevDay.day.cycleStartDate === d.day.cycleStartDate && !prevDay.lightRain) {
      if (rankOf(d.painting) > rankOf(prevDay.painting)) {
        const detail = `storm day ${d.day.status.dayOfPeriod} goes back from ${word(prevDay.painting)} to ${word(d.painting)}`;
        out.push(fail('D3', d.date, detail, { ...extra, before: prevDay.painting, beforeStatus: prevDay.day.status, part: 'goes back' }));
      }
    }
    const last = nextDay && (!isStorm(nextDay) || nextDay.day.cycleStartDate !== d.day.cycleStartDate);
    if (last && !has(d.painting, 'easing', 'clearing')) {
      out.push(fail('D3', d.date, `a storm's last day (day ${d.day.status.dayOfPeriod}) shows ${word(d.painting)}`, { ...extra, part: 'last day' }));
    }
    if (d.day.status.overdue && !has(d.painting, 'easing')) {
      const detail = `storm day ${d.day.status.dayOfPeriod}, past its usual length, shows ${word(d.painting)}`;
      out.push(fail('D3', d.date, detail, { ...extra, part: 'overdue' }));
    }
  }
  return out;
};

// The storm's heads-up window, as settled with the user (§9 Q2, Q8): written out, not read from
// the app, so a change there shows here.
const LAST_DAYS = 3;

// Days a gathering sky may show: the last 3 of a cycle, or late.
const mayGather = (d: ForecastDayView) =>
  d.day.status.kind === 'late' || (d.day.status.kind === 'cycle' && d.day.status.daysUntilExpectedPeriod <= LAST_DAYS);

// The 2 days after a storm, when a sky that also clears may show.
function justAfterStorm(days: ForecastDayView[], i: number): boolean {
  return [1, 2].some((back) => days[i - back] && isStorm(days[i - back]));
}

const D4: Check = ({ now }) =>
  now.screens.forecast
    .filter((d) => !isStorm(d) && !d.lightRain && has(d.painting, 'peak', 'rain', 'easing', 'lightRain'))
    .map((d) => fail('D4', d.date, `no storm, yet ${word(d.painting)} (${d.phase})`, { painting: d.painting, status: d.day.status }));

const D5: Check = ({ now }) =>
  now.screens.forecast
    .filter((d) => has(d.painting, 'lightRain') && !d.lightRain)
    .map((d) => fail('D5', d.date, `${word(d.painting)} on a day not marked light rain (${d.phase})`, { painting: d.painting, status: d.day.status }));

const D6: Check = ({ now }) => {
  const days = now.screens.forecast;
  return days.flatMap((d, i) => {
    if (isStorm(d) || d.lightRain || !has(d.painting, 'gathering') || mayGather(d)) return [];
    if (has(d.painting, 'clearing') && justAfterStorm(days, i)) return [];
    if (has(d.painting, 'dry')) return [];
    return [fail('D6', d.date, `a gathering sky ${word(d.painting)} on ${d.phase} day ${d.day.cycleDay}`, { painting: d.painting, status: d.day.status })];
  });
};

// D7: from one day to the next the sky stays or moves one step along the story.
const NEXT_STAGES: Record<SkyStage, SkyStage[]> = {
  dry: ['dry', 'gathering'],
  gathering: ['gathering', 'peak'],
  peak: ['peak', 'rain', 'easing'],
  rain: ['rain', 'easing'],
  easing: ['easing', 'clearing'],
  clearing: ['clearing', 'dry'],
  lightRain: ['lightRain'],
};

const D7: Check = ({ now }) => {
  const out: Failure[] = [];
  const days = now.screens.forecast;
  const after = new Map(days.map((d, i) => [d.date, days[i + 1]]));
  // A storm of one day: its first day is also its last, which eases (D3), so it starts easing (user,
  // 2026-10-22). On the list's last row there's no next day to tell: it may be one.
  const oneDay = (d: ForecastDayView) => {
    const next = after.get(d.date);
    return !next || !isStorm(next) || next.day.cycleStartDate !== d.day.cycleStartDate;
  };
  for (const [a, b] of pairs(days)) {
    if (a.lightRain || b.lightRain) continue;
    // A storm may start from any sky (a storm logged early jumps dry → peak).
    if (isStorm(b) && b.day.cycleDay === 1 && (has(b.painting, 'peak') || (oneDay(b) && has(b.painting, 'easing')))) continue;
    const ok = stages(a.painting).some((sa) => stages(b.painting).some((sb) => NEXT_STAGES[sa].includes(sb)));
    if (!ok) {
      out.push(
        fail('D7', b.date, `${word(a.painting)} (${stages(a.painting).join('/')}) then ${word(b.painting)} (${stages(b.painting).join('/')})`, {
          painting: b.painting,
          before: a.painting,
          status: b.day.status,
          beforeStatus: a.day.status,
        })
      );
    }
  }
  return out;
};

const D8: Check = ({ now }) =>
  now.screens.forecast
    .filter((d) => d.day.status.kind === 'late' && !d.lightRain && !has(d.painting, 'gathering'))
    .map((d) => fail('D8', d.date, `a late day shows ${word(d.painting)}`, { painting: d.painting, status: d.day.status }));

// ---- E. Light rain ----

const E2: Check = ({ now }) => {
  const { state, screens } = now;
  if (!state.lightRainDays.includes(state.todayISO)) return [];
  const storm = screens.status.kind === 'period';
  const out: Failure[] = [];
  if (!storm && screens.home.painting !== LIGHT_RAIN_PAINTING) out.push(fail('E2', state.todayISO, `marked, yet ${word(screens.home.painting)}`));
  if (!storm && screens.home.banner.message !== t('banner.lightRainToday')) out.push(fail('E2', state.todayISO, `marked, banner "${screens.home.banner.message}"`));
  if (storm && screens.home.painting === LIGHT_RAIN_PAINTING) {
    out.push(fail('E2', state.todayISO, 'a storm day marked light rain lost its storm sky', { painting: screens.home.painting, status: screens.status }));
  }
  return out;
};

// ---- F. Home ----

function expectedBanner(now: Morning): string {
  const { screens, state } = now;
  const { status, next } = screens;
  if (status.kind === 'period') return status.overdue ? t('banner.longerStorm') : t('banner.stormUnderWay');
  if (state.lightRainDays.includes(state.todayISO)) return t('banner.lightRainToday');
  if (status.kind === 'late') return t('banner.stormLate');
  if (next.due) return t('banner.stormToday'); // from its expected day until it comes or runs late
  const days = daysBetween(state.todayISO, next.expected);
  if (days <= 0) return t('banner.stormToday');
  if (days === 1) return t('banner.stormTomorrow');
  if (days <= LAST_DAYS) return t('banner.stormInDays', { count: days });
  return t('banner.question');
}

const F1: Check = ({ now }) => {
  const wanted = expectedBanner(now);
  const shown = now.screens.home.banner.message;
  return shown === wanted ? [] : [fail('F1', now.state.todayISO, `banner "${shown}", expected "${wanted}"`)];
};

const F2: Check = ({ now }) => {
  const byDate = new Map(now.screens.forecast.map((d) => [d.date, d]));
  return now.screens.home.strip.flatMap((tile, i) => {
    const want = i === 0 ? now.screens.home.word : byDate.get(tile.date)?.word;
    return tile.weather.label === want ? [] : [fail('F2', tile.date, `the strip says "${tile.weather.label}", the Forecast "${want}"`)];
  });
};

const F3: Check = ({ now }) => {
  const { state, screens } = now;
  const { current, passed } = screens.home.cycles;
  const out: Failure[] = [];
  if (current.startDate !== state.log.currentCycle.periodStartDate || current.endDate !== state.log.currentCycle.periodEndDate) {
    out.push(fail('F3', state.todayISO, 'the card shows another current storm'));
  }
  const history = state.log.history;
  const wanted = history.slice(-2).reverse();
  if (passed.length !== wanted.length) out.push(fail('F3', state.todayISO, `the card shows ${passed.length} passed storms, ${wanted.length} expected`));
  passed.forEach((row, i) => {
    const record = wanted[i];
    if (!record || row.startDate !== record.periodStartDate) out.push(fail('F3', state.todayISO, `row ${i} is the storm of ${row.startDate}`));
    else if (row.endLogged !== !!record.periodEndDate) out.push(fail('F3', row.startDate, `"~" shown: ${!row.endLogged}, end logged: ${!!record.periodEndDate}`));
  });
  return out;
};

// ---- G. Your cycles ----

const G3: Check = ({ now }) => {
  const q = now.screens.missedLog;
  return q && (now.state.settings.keptLongCycles ?? []).includes(q.cycleStart)
    ? [fail('G3', q.cycleStart, 'the long-gap card asks again about a cycle answered "just long"')]
    : [];
};

const G4: Check = ({ now }) => {
  const { state, screens } = now;
  const storms = stormsOf(state);
  const history = state.log.history;
  const out: Failure[] = [];
  if (screens.passed.length !== history.length) out.push(fail('G4', state.todayISO, `${screens.passed.length} rows for ${history.length} passed storms`));
  screens.passed.forEach((row, i) => {
    const k = history.length - 1 - i;
    const record = history[k];
    if (!record) return;
    const nextStart = storms[k + 1].periodStartDate;
    const problems = [
      row.startDate !== record.periodStartDate && 'start',
      row.cycleLength !== daysBetween(record.periodStartDate, nextStart) && 'cycle length',
      record.periodEndDate && row.endDate !== record.periodEndDate && 'end',
      row.endDate >= nextStart && 'end after the next storm',
      row.stormDays !== daysBetween(row.startDate, row.endDate) + 1 && 'storm days',
    ].filter(Boolean);
    if (problems.length) out.push(fail('G4', record.periodStartDate, `row: ${problems.join(', ')}`));
  });
  return out;
};

// ---- H. Settings ----

const H1: Check = ({ now }) => {
  const { cycles, storms } = learnedCounts(now.state);
  const want = { cycle: cycles < 3, storm: cycles < 3 || storms === 0 };
  const shown = now.screens.settings.editable;
  return shown.cycle === want.cycle && shown.storm === want.storm
    ? []
    : [fail('H1', now.state.todayISO, `editable ${JSON.stringify(shown)}, expected ${JSON.stringify(want)} (${cycles} cycles, ${storms} storm lengths)`)];
};

const H3: Check = ({ now }) => {
  const want = !!now.state.settings.cycleVaries && learnedCounts(now.state).cycles < 3;
  return (now.screens.settings.cycleRow === t('lengths.varies')) === want ? [] : [fail('H3', now.state.todayISO, `"${now.screens.settings.cycleRow}"`)];
};

// ---- I. Reminders ----

const I1: Check = ({ now }) =>
  now.screens.reminders.flatMap((r) => {
    if (r.date < now.state.todayISO) return [fail('I1', r.date, `${r.kind} booked in the past`)];
    if (!now.state.prefs.reminders.enabled[r.kind]) return [fail('I1', r.date, `${r.kind} booked with its switch off`)];
    return [];
  });

const I2: Check = ({ now }) => {
  const { state, screens } = now;
  return screens.allReminders.flatMap((r) => {
    if (r.kind !== 'stormComing') return [];
    if (!state.log.currentCycle.periodEndDate) return [fail('I2', r.date, '"before your storm" while a storm has no end')];
    const before = r.title === REMINDER_COPY.stormComing.dayBefore.title ? 1 : 2;
    if (!screens.next.late && addDays(r.date, before) !== screens.next.expected) {
      return [fail('I2', r.date, `"before your storm" speaks of ${addDays(r.date, before)}, Home of ${screens.next.expected}`)];
    }
    return [];
  });
};

const I3: Check = ({ now }) => {
  const { state } = now;
  const lateOn = (date: string) => getDayStatus(state.settings, state.log.currentCycle, state.log.history, date, date).status.kind === 'late';
  return now.screens.allReminders.flatMap((r) => {
    if (r.kind !== 'stormLate') return [];
    if (!lateOn(r.date) || lateOn(addDays(r.date, -1))) return [fail('I3', r.date, '"running late" not on the first late day')];
    return [];
  });
};

const I4: Check = ({ now }) => {
  const { state, screens } = now;
  const { periodStartDate, periodEndDate } = state.log.currentCycle;
  const asked = screens.allReminders.filter((r) => r.kind === 'stormStillLogged');
  // Usual length + 3 days into the storm, then every 3 days, 4 at most; days gone by skipped (N1).
  const series = [0, 1, 2, 3].map((i) => addDays(periodStartDate, screens.averages.periodLength + 3 + 3 * i - 1));
  const want = periodEndDate ? [] : series.filter((d) => d >= state.todayISO);
  const got = asked.map((r) => r.date);
  return JSON.stringify(got) === JSON.stringify(want)
    ? []
    : [fail('I4', state.todayISO, `"has your storm stopped?" on ${JSON.stringify(got)}, expected ${JSON.stringify(want)}`)];
};

const PLAN_AHEAD = 28;
const I5: Check = ({ now }) => {
  const { state, screens } = now;
  const today = state.todayISO;
  const every = state.prefs.reminders.journalEvery;
  const since = state.prefs.reminders.journalSince ?? today;
  const pages = Object.keys(state.logsByDate).filter((d) => d <= today).sort();
  const nudges = screens.allReminders.filter((r) => r.kind === 'journal').map((r) => r.date);
  const out: Failure[] = [];
  // The first nudge: `every` days after the last page or the day it was set, the first such day from today.
  const anchor = [pages.at(-1), addDays(since, -1)].filter((d): d is string => !!d).sort().at(-1) as string;
  let first = addDays(anchor, every);
  while (first < today) first = addDays(first, every);
  if (nudges[0] !== first) out.push(fail('I5', today, `first journal nudge ${nudges[0]}, expected ${first}`));
  for (let i = 1; i < nudges.length; i++) {
    if (daysBetween(nudges[i - 1], nudges[i]) !== every) out.push(fail('I5', nudges[i], `nudges ${nudges[i - 1]} and ${nudges[i]}, every ${every}`));
  }
  if (nudges.length < 2 || (nudges.at(-1) as string) < addDays(today, PLAN_AHEAD - every + 1)) {
    out.push(fail('I5', today, `nudges ${nudges.length}, up to ${nudges.at(-1)}`));
  }
  for (const n of nudges) if (state.logsByDate[n]) out.push(fail('I5', n, 'a nudge on a day with a page'));
  return out;
};

const I6: Check = ({ now }) => {
  const { state } = now;
  return now.screens.allReminders.flatMap((r) => {
    if (r.kind !== 'journal') return [];
    const phase = getStatusPhase(getDayStatus(state.settings, state.log.currentCycle, state.log.history, r.date, state.todayISO).status);
    const want = getJournalReminderText(phase, r.date);
    return r.title === want.title && r.body === want.body ? [] : [fail('I6', r.date, `nudge "${r.title}" isn't the ${phase} words`)];
  });
};

const I7: Check = ({ now }) =>
  now.screens.allReminders
    .filter((r) => clinicalWordsFor(getLanguage()).test(`${r.title} ${r.body}`))
    .map((r) => fail('I7', r.date, `clinical word in "${r.title} ${r.body}"`));

const I8: Check = ({ now }) => {
  const { reminders, remindersOffered } = now.state.prefs;
  const groups = { storm: ['stormComing', 'stormLate', 'stormStillLogged'], journal: ['journal'] } as const;
  return (['storm', 'journal'] as const).flatMap((o) => {
    const want = !remindersOffered[o] && !groups[o].some((k) => reminders.enabled[k]);
    return now.screens.offers[o] === want ? [] : [fail('I8', now.state.todayISO, `the ${o} offer shown: ${now.screens.offers[o]}`)];
  });
};

// ---- J. Journal ----

const J1: Check = ({ now }) => {
  const today = now.state.todayISO;
  return now.screens.forecast.flatMap((d) => {
    const want = d.date === today || (d.date < today && !!now.state.logsByDate[d.date]);
    return d.canOpenJournal === want ? [] : [fail('J1', d.date, `journal opens: ${d.canOpenJournal}`)];
  });
};

const J4: Check = ({ now }) => {
  const choices = now.screens.skyChoices;
  const out: Failure[] = [];
  if (choices.length !== 4) out.push(fail('J4', now.state.todayISO, `${choices.length} sky cards`));
  if (choices[0]?.painting !== now.screens.home.painting) out.push(fail('J4', now.state.todayISO, "the first sky card isn't today's sky"));
  const phases = choices.map((c) => c.phase);
  if (new Set(phases).size !== phases.length) out.push(fail('J4', now.state.todayISO, `sky cards repeat a season: ${phases.join(', ')}`));
  return out;
};

const J5: Check = ({ now }) =>
  now.screens.forecast
    .filter((d) => d.calendarMark !== (!!now.state.logsByDate[d.date] && !now.state.logsByDate[d.date].skipped))
    .map((d) => fail('J5', d.date, `the calendar's notebook: ${d.calendarMark}, a written page: ${!d.calendarMark}`));

// ---- L. The phone's clock ----

const L2: Check = ({ now }) => {
  const { state } = now;
  const today = state.todayISO;
  const out: Failure[] = [];
  if (canAddStormOn(state.log, addDays(today, 1), today)) out.push(fail('L2', today, 'a new storm can start tomorrow'));
  stormsOf(state).forEach((storm, i) => {
    const start = getStartBounds(state.log, i, today);
    const end = getEndBounds(state.log, i, storm.periodStartDate, today);
    if (start.max > today || end.max > today) out.push(fail('L2', today, `storm #${i}'s pickers reach after today`));
  });
  return out;
};

export const MORNING_PROMISES: Record<string, Check> = {
  A1, A3, A4, A7, B1, B2, B3, B4, B5, B6, B7, B8, C1, C2, C3, C4, C5, C6, C8,
  D1, D2, D3, D4, D5, D6, D7, D8, E2, F1, F2, F3, G3, G4, H1, H3,
  I1, I2, I3, I4, I5, I6, I7, I8, J1, J4, J5, L2,
};

// ---- Promises about one action (before → after) ----

export interface ActionContext {
  before: AppState;
  after: AppState;
  action: string; // ACTIONS' name
  label: string;
}

const stormsIn = (s: AppState) => (s.log ? [...s.log.history, s.log.currentCycle] : []);
const json = (v: unknown) => JSON.stringify(v);
// The same data whatever order its keys were written in (a relaunch reads them back in its own).
const canonical = (v: unknown): string =>
  JSON.stringify(v, (_, x) =>
    x && typeof x === 'object' && !Array.isArray(x) ? Object.fromEntries(Object.entries(x).sort(([a], [b]) => a.localeCompare(b))) : x
  );

export const ACTION_PROMISES: Record<string, (c: ActionContext) => string | null> = {
  // A5: deleting a storm takes it out and leaves every other storm as it was.
  A5: ({ before, after, action, label }) => {
    if (action !== 'delete a storm') return null;
    const index = Number(/#(\d+)/.exec(label)?.[1]);
    const want = stormsIn(before).filter((_, i) => i !== index);
    return json(stormsIn(after)) === json(want) ? null : `after ${label}: ${json(after.log)}`;
  },
  // A6, K4: closing and opening the app changes nothing.
  A6: ({ before, after, action }) => {
    if (action !== 'relaunch') return null;
    return canonical(before) === canonical(after) ? null : `the app came back different: ${json(before.log)} → ${json(after.log)}`;
  },
  // A8: Home's Update never moves or deletes a storm: only the latest's end changes, or one is added.
  A8: ({ before, after, action }) => {
    if (action !== 'log a new storm on Home' && action !== 'end the storm on Home') return null;
    const was = stormsIn(before);
    const now = stormsIn(after);
    if (action === 'end the storm on Home') {
      const same = was.slice(0, -1).every((s, i) => json(s) === json(now[i])) && now.at(-1)?.periodStartDate === was.at(-1)?.periodStartDate;
      return now.length === was.length && same ? null : `Update moved a storm: ${json(was)} → ${json(now)}`;
    }
    const kept = was.every((s) => now.some((n) => json(n) === json(s)));
    return now.length === was.length + 1 && kept ? null : `Update changed another storm: ${json(was)} → ${json(now)}`;
  },
  // G2: adding the storm the long-gap card suggests takes the card away.
  G2: ({ after, label }) => {
    if (!label.startsWith('long gap: add') || !after.settings) return null;
    const q = missedLogQuestion(after as Onboarded);
    return q && label.includes(q.likelyDay) ? `the card still asks about ${q.cycleStart}` : null;
  },
  // K1: a backup restored straight after its export gives back the same app.
  K1: ({ after, action }) => {
    if (action !== 'export') return null;
    const read = readBackup(after.files[after.files.length - 1]);
    if (!read.ok) return `the backup can't be read back: ${read.problem}`;
    const { settings, currentCycle, history, logsByDate, lightRainDays, prefs } = read.backup;
    const back = { settings, log: { currentCycle, history }, logsByDate, lightRainDays, prefs };
    const was = { settings: after.settings, log: after.log, logsByDate: after.logsByDate, lightRainDays: after.lightRainDays, prefs: after.prefs };
    return canonical(back) === canonical(was) ? null : 'the restored backup differs from the app it came from';
  },
  // J2: a past page never changes; today's page changes only by its own Save (T14). A restore or
  // Delete my data aside.
  J2: ({ before, after, action }) => {
    if (action.startsWith('restore') || action === 'delete my data' || action === 'onboard') return null;
    const changed = Object.entries(before.logsByDate)
      .filter(([date, page]) => json(after.logsByDate[date]) !== json(page))
      .filter(([date]) => !(action === "change today's page" && date === before.todayISO));
    return changed.length ? `${action} changed the pages of ${changed.map(([d]) => d).join(', ')}` : null;
  },
  // J3: a written page holds a known sky offered that day and at most 4 known moods.
  // A changed page: its sky offered that day, or the one it already had (T14).
  J3: ({ before, after, action }) => {
    const changing = action === "change today's page";
    if ((action !== "write today's page" && !changing) || !before.settings) return null;
    const page: DayLog | undefined = after.logsByDate[after.todayISO];
    if (!page?.sky) return 'a written page without a sky';
    const offered = (changing ? changeSkyChoices(before as Onboarded, before.todayISO) : skyChoices(before as Onboarded)).map((c) => c.painting);
    const moods = page.mood ?? [];
    if (!offered.includes(page.sky.painting)) return `the page's sky ${page.sky.painting} wasn't offered`;
    if (!Object.hasOwn(PAINTING_WEATHER, page.sky.painting)) return `unknown painting ${page.sky.painting}`;
    if (moods.length > 4 || moods.some((m) => !MOOD_ICONS.some((i) => i.id === m))) return `moods ${json(moods)}`;
    return null;
  },
};
