// What every screen shows on a morning (docs/features/story-tests.md §4), worked out with the
// same functions the screens use. Tests only.
import { PaintingId } from '../../content/skies';
import { EffectiveAverages, getCycleLengths, getEffectiveAverages, getPeriodLengths } from '../cycleStats';
import { CycleStatus, formatCycleDay, getCycleDayNumber, getCycleStatus } from '../cycleStatus';
import { addDays, monthBounds, monthIndex, monthOf, shiftMonth } from '../dateMath';
import {
  CurrentCycleSummary,
  DayStatus,
  getCurrentCycleSummary,
  getDayStatus,
  getNextStorm,
  getPassedCycles,
  getStatusPhase,
  ForecastPhase,
  NextStorm,
  PassedCycle,
} from '../forecast';
import { DayForecast, getHomeBanner, getHomeStrip, HomeBanner } from '../home';
import { canOpenJournal, isWrittenPage, SkyChoice } from '../journal';
import { MissedLogQuestion } from '../missedLog';
import { formatSeasonSubtitle, getDailyPhaseContent, getPhaseLabel, getSeasonDay } from '../phaseContent';
import { PlannedReminder, planReminders, ReminderOffer, shouldOfferReminders } from '../reminders';
import { getDayPainting } from '../skies';
import { getDayWeather } from '../weather';
import { editableLengths, missedLogQuestion, Onboarded, skyChoices } from './app';

// The Forecast's reach (ForecastScreen): 12 months back or the first logged month, 6 ahead.
const MONTHS_BACK = 12;
const MONTHS_AHEAD = 6;
const HOME_CYCLES_SHOWN = 2; // YourCyclesCard

// Your cycles' rows walk every day of every past cycle: kept per log and settings (both are
// replaced, never changed, when they change; usePassedCycles does the same).
const passedCache = new WeakMap<object, WeakMap<object, PassedCycle[]>>();
function passedCycles(state: Onboarded): PassedCycle[] {
  const bySettings = passedCache.get(state.log) ?? new WeakMap<object, PassedCycle[]>();
  passedCache.set(state.log, bySettings);
  let passed = bySettings.get(state.settings);
  if (!passed) {
    passed = getPassedCycles(state.settings, state.log.currentCycle, state.log.history);
    bySettings.set(state.settings, passed);
  }
  return passed;
}

export interface ForecastDayView {
  date: string;
  day: DayStatus;
  phase: ForecastPhase;
  painting: PaintingId;
  word: string; // the Forecast's word (getDayWeather)
  lightRain: boolean;
  listMark: boolean; // the list's notebook (journalLink.written)
  calendarDot: boolean; // the calendar's dot (a written page)
  canOpenJournal: boolean;
}

export interface Screens {
  todayISO: string;
  averages: EffectiveAverages;
  status: CycleStatus; // Home's today
  next: NextStorm;
  home: {
    title: string;
    subtitle: string;
    banner: HomeBanner;
    painting: PaintingId;
    word: string;
    strip: DayForecast[];
    cycles: { current: CurrentCycleSummary; passed: PassedCycle[] };
    offer: boolean; // the storm reminder offer card
  };
  season: { name: string; dayText: string; stage: string };
  settings: {
    dayNumber: number; // the status row's "Day N"
    editable: { storm: boolean; cycle: boolean };
    cycleRow: string; // "Days between storms" value
  };
  forecast: ForecastDayView[]; // oldest first, from `from` to `to`
  from: string;
  to: string;
  passed: PassedCycle[]; // Your cycles, newest first
  missedLog: MissedLogQuestion | null;
  reminders: PlannedReminder[]; // as booked with the person's switches
  allReminders: PlannedReminder[]; // as booked with every switch on
  offers: Record<ReminderOffer, boolean>;
  skyChoices: SkyChoice[];
}

// The Forecast's months: the calendar's whole reach (full), or the list's (today to the last month).
export function forecastReach(state: Onboarded, full: boolean): { from: string; to: string } {
  const { log, todayISO } = state;
  const thisMonth = monthOf(todayISO);
  const firstLogged = monthOf(log.history[0]?.periodStartDate ?? log.currentCycle.periodStartDate);
  const back = shiftMonth(thisMonth, -MONTHS_BACK);
  const earliest = monthIndex(firstLogged) < monthIndex(back) ? firstLogged : back;
  const to = monthBounds(shiftMonth(thisMonth, MONTHS_AHEAD)).lastISO;
  return { from: full ? monthBounds(earliest).firstISO : todayISO, to };
}

export function readScreens(state: Onboarded, full: boolean): Screens {
  const { settings, log, todayISO, lightRainDays, logsByDate, prefs } = state;
  const { currentCycle, history } = log;
  const averages = getEffectiveAverages(history, currentCycle.periodStartDate, settings);
  const status = getCycleStatus(settings, currentCycle, history, todayISO);
  const next = getNextStorm(averages, currentCycle, history, todayISO);
  const lightRainToday = lightRainDays.includes(todayISO);
  const painting = getDayPainting(todayISO, status, lightRainToday);

  // Home and Season (useTodayStatus).
  const season = getSeasonDay(status, averages.periodLength);
  const daily = getDailyPhaseContent(season.phase, season.dayWithinPhase, season.stage);
  const dayText = formatCycleDay(getCycleDayNumber(currentCycle.periodStartDate, todayISO), averages.cycleLength);
  const phaseLabel = getPhaseLabel(season.phase);
  const title = season.betweenSeasons ? 'Between seasons' : daily.content.displayName;
  const passed = passedCycles(state);

  const { from, to } = forecastReach(state, full);
  const forecast: ForecastDayView[] = [];
  for (let date = from; date <= to; date = addDays(date, 1)) {
    const day = getDayStatus(settings, currentCycle, history, date, todayISO);
    const lightRain = lightRainDays.includes(date);
    const page = logsByDate[date];
    forecast.push({
      date,
      day,
      phase: getStatusPhase(day.status),
      painting: getDayPainting(date, day.status, lightRain),
      word: getDayWeather(day.status, date, lightRain).label,
      lightRain,
      listMark: isWrittenPage(page),
      calendarDot: isWrittenPage(page),
      canOpenJournal: canOpenJournal(date, todayISO, !!page),
    });
  }

  const editable = editableLengths(state);
  const cycleLearned = !editable.cycle;
  const reminderInput = { settings, currentCycle, history, journalDates: Object.keys(logsByDate), todayISO };
  const allOn = {
    ...prefs.reminders,
    enabled: { stormComing: true, stormLate: true, stormStillLogged: true, journal: true },
    journalSince: prefs.reminders.journalSince ?? todayISO,
  };

  return {
    todayISO,
    averages,
    status,
    next,
    home: {
      title,
      subtitle: formatSeasonSubtitle(phaseLabel, dayText),
      banner: getHomeBanner(status, next, todayISO, lightRainToday),
      painting,
      word: getDayWeather(status, todayISO, lightRainToday).label,
      strip: getHomeStrip(settings, currentCycle, history, todayISO, status, lightRainToday),
      cycles: { current: getCurrentCycleSummary(currentCycle, todayISO), passed: passed.slice(0, HOME_CYCLES_SHOWN) },
      offer: shouldOfferReminders('storm', prefs.reminders, prefs.remindersOffered),
    },
    season: { name: title, dayText, stage: season.stage },
    settings: {
      dayNumber: getCycleDayNumber(currentCycle.periodStartDate, todayISO),
      editable,
      cycleRow: settings.cycleVaries && !cycleLearned ? 'It varies' : `${averages.cycleLength} days`,
    },
    forecast,
    from,
    to,
    passed,
    missedLog: missedLogQuestion(state),
    reminders: planReminders({ ...reminderInput, prefs: prefs.reminders }),
    allReminders: planReminders({ ...reminderInput, prefs: allOn }),
    offers: {
      storm: shouldOfferReminders('storm', prefs.reminders, prefs.remindersOffered),
      journal: shouldOfferReminders('journal', prefs.reminders, prefs.remindersOffered),
    },
    skyChoices: skyChoices(state),
  };
}

// The cycles the log holds, for the promises (lengths the forecast learns from).
export const learnedCounts = (state: Onboarded) => ({
  cycles: getCycleLengths(state.log.history, state.log.currentCycle.periodStartDate).length,
  storms: getPeriodLengths(state.log.history).length,
});
