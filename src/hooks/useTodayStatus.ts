import { getEffectiveAverages } from '../domain/cycleStats';
import { getCycleStatus } from '../domain/cycleStatus';
import { daysBetween } from '../domain/dateMath';
import { getDailyPhaseContent, getPhaseLabel, getSeasonDay } from '../domain/phaseContent';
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
  if (!settings || !currentCycle) return null;

  const averages = getEffectiveAverages(history, currentCycle.periodStartDate, settings);
  const status = getCycleStatus(settings, currentCycle, history, todayISO);
  const season = getSeasonDay(status, averages.periodLength);
  const daily = getDailyPhaseContent(season.phase, season.dayWithinPhase, season.stage);

  const cycleDayNumber = Math.max(daysBetween(currentCycle.periodStartDate, todayISO) + 1, 1);
  // Past the usual length there's no "of 28" to count towards.
  const dayText =
    cycleDayNumber <= averages.cycleLength ? `Day ${cycleDayNumber} of ${averages.cycleLength}` : `Day ${cycleDayNumber}`;
  const phaseLabel = getPhaseLabel(season.phase);
  const seasonKey: Season = season.betweenSeasons ? 'between' : daily.content.season;

  return {
    settings,
    currentCycle,
    history,
    todayISO,
    averages,
    status,
    painting: getDayPainting(todayISO, status, lightRainToday), // today's sky, light rain included
    season,
    daily,
    seasonName: season.betweenSeasons ? 'Between seasons' : daily.content.displayName,
    phaseLabel,
    subtitle: `${phaseLabel}  -  ${dayText}`,
    seasonKey,
    gradient: gradients.season[seasonKey],
  };
}

export type TodayStatus = NonNullable<ReturnType<typeof useTodayStatus>>;
