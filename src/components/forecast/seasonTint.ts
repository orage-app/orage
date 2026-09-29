import { ForecastPhase } from '../../domain/forecast';

// The storm (winter) and the full sun (summer) are what people look for, so only they are coloured
// in full: the whole group card in the list, a band behind the days in the calendar. The other
// seasons keep their colour quiet: the list's group header, the calendar's day number.
export function isHighlightSeason(phase: ForecastPhase): boolean {
  return phase === 'menstrual' || phase === 'ovulation';
}
