import { useMemo } from 'react';
import { getEffectiveAverages } from '../domain/cycleStats';
import { formatCycleDay, getCycleDayNumber, getCycleStatus } from '../domain/cycleStatus';
import { getNextStorm } from '../domain/forecast';
import { formatSeasonSubtitle, getDailyPhaseContent, getPhaseLabel, getSeasonDay } from '../domain/phaseContent';
import { getDayPainting } from '../domain/skies';
import { useCycleStore } from '../store/cycleStore';
import { useLogStore } from '../store/logStore';
import { gradients, Season } from '../theme';
import { useTodayISO } from './useTodayISO';

// Everything the season-led screens (Home, Season) show about today.
// Returns null until onboarding has set settings and a current cycle.
export function useTodayStatus() {
  const settings = useCycleStore((s) => s.settings);
  const currentCycle = useCycleStore((s) => s.currentCycle);
  const history = useCycleStore((s) => s.history);
  const todayISO = useTodayISO();
  const lightRainToday = useLogStore((s) => s.lightRainDays.includes(todayISO));

  // Worked out once per change of its inputs, not per render: it walks the averages and the storm
  // push several times over (status, next storm, sky). The screens rebuild on a language change
  // (the NavigationContainer is keyed by it), so the copy stays in the language it shows.
  return useMemo(() => {
    if (!settings || !currentCycle) return null;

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
      dayText, // "Day 10 of 28"
      subtitle: formatSeasonSubtitle(phaseLabel, dayText),
      seasonKey,
      gradient: gradients.season[seasonKey],
    };
  }, [settings, currentCycle, history, todayISO, lightRainToday]);
}

export type TodayStatus = NonNullable<ReturnType<typeof useTodayStatus>>;
