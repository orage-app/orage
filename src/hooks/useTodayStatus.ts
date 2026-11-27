import { useMemo } from 'react';
import { getEffectiveAverages } from '../domain/cycleStats';
import { formatCycleDay, getCycleDayNumber, getCycleStatus } from '../domain/cycleStatus';
import { addDays } from '../domain/dateMath';
import { getNextStorm } from '../domain/forecast';
import { formatSeasonSubtitle, getDailyPhaseContent, getPhaseLabel, getSeasonDay } from '../domain/phaseContent';
import { getDayPainting } from '../domain/skies';
import { CurrentCycle, CycleRecord, CycleSettings } from '../domain/types';
import { useCycleStore } from '../store/cycleStore';
import { useLogStore } from '../store/logStore';
import { usePreviewDay } from '../store/previewDay';
import { gradients, Season } from '../theme';
import { useTodayISO } from './useTodayISO';

// Everything the season-led screens (Home, Season) show about a day: today, or in a dev build the
// day the preview bar picked (src/store/previewDay.ts).
export function getTodayStatus(
  settings: CycleSettings,
  currentCycle: CurrentCycle,
  history: CycleRecord[],
  todayISO: string,
  lightRainToday: boolean
) {
  const averages = getEffectiveAverages(history, currentCycle.periodStartDate, settings);
  const status = getCycleStatus(settings, currentCycle, history, todayISO);
  const season = getSeasonDay(status, averages.periodLength);
  const daily = getDailyPhaseContent(season.phase, season.dayWithinPhase, season.stage);

  const cycleDayNumber = getCycleDayNumber(currentCycle.periodStartDate, todayISO);
  const dayText = formatCycleDay(cycleDayNumber, averages.cycleLength);
  const phaseLabel = getPhaseLabel(season.phase);
  const seasonKey: Season = season.betweenSeasons ? 'between' : daily.content.season;

  return {
    settings,
    currentCycle,
    history,
    todayISO,
    averages,
    status,
    next: getNextStorm(averages, currentCycle, history, todayISO), // the next storm, its day and range
    painting: getDayPainting(todayISO, status, lightRainToday), // today's sky, light rain included
    season,
    daily,
    seasonName: season.betweenSeasons ? getPhaseLabel('late') : daily.content.displayName,
    phaseLabel,
    cycleDayNumber,
    dayText, // "Day 10 of 28"
    subtitle: formatSeasonSubtitle(phaseLabel, dayText),
    seasonKey,
    gradient: gradients.season[seasonKey],
  };
}

// A dev preview of another day reads a storm still under way as ending on its usual last day (or
// today, if it already ran longer), as the Forecast does; with no end every later day would read
// as more storm. Only what the preview shows: the saved cycle never changes.
export function getPreviewCycle(
  settings: CycleSettings,
  currentCycle: CurrentCycle,
  history: CycleRecord[],
  realTodayISO: string
): CurrentCycle {
  if (currentCycle.periodEndDate) return currentCycle;
  const { periodLength } = getEffectiveAverages(history, currentCycle.periodStartDate, settings);
  const usualEnd = addDays(currentCycle.periodStartDate, periodLength - 1);
  return { ...currentCycle, periodEndDate: usualEnd > realTodayISO ? usualEnd : realTodayISO };
}

// Today's status for Home and Season. Returns null until onboarding has set settings and a current
// cycle. `todayISO` is the day shown (a dev preview can move it); `realTodayISO` is the phone's
// today, the one anything that saves uses.
export function useTodayStatus() {
  const settings = useCycleStore((s) => s.settings);
  const currentCycle = useCycleStore((s) => s.currentCycle);
  const history = useCycleStore((s) => s.history);
  const realTodayISO = useTodayISO();
  const preview = usePreviewDay();
  const todayISO = preview.offsetDays ? addDays(realTodayISO, preview.offsetDays) : realTodayISO;
  const lightRainToday = useLogStore((s) => s.lightRainDays.includes(todayISO));

  // Worked out once per change of its inputs, not per render: it walks the averages and the storm
  // push several times over (status, next storm, sky). The screens rebuild on a language change
  // (the NavigationContainer is keyed by it), so the copy stays in the language it shows.
  return useMemo(() => {
    if (!settings || !currentCycle) return null;
    const previewing = preview.offsetDays !== 0 || preview.painting !== null;
    const cycle = previewing ? getPreviewCycle(settings, currentCycle, history, realTodayISO) : currentCycle;
    const today = getTodayStatus(settings, cycle, history, todayISO, lightRainToday);
    // The saved cycle, not the preview's: Home's Update sheet and Your cycles act on it.
    return { ...today, currentCycle, realTodayISO, painting: preview.painting ?? today.painting };
  }, [settings, currentCycle, history, todayISO, realTodayISO, lightRainToday, preview]);
}

export type TodayStatus = NonNullable<ReturnType<typeof useTodayStatus>>;
