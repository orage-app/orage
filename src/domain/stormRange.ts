import { daysBetween, formatRelativeDay } from './dateMath';
import type { NextStorm } from './forecast';
import { STORM_INCOMING_DAYS } from './weather';

// How Home words the next storm (docs/features/forecast.md §9): the day first, then how firm it is in a
// quieter line, in words rather than a far-off span. Late, it never counts the days.

export interface StormBanner {
  message: string;
  note: string;
}

// "a few days": how far either side of the expected day the storm may come.
export function rangeWords(next: NextStorm): string {
  const half = Math.max(daysBetween(next.earliest, next.expected), daysBetween(next.expected, next.latest));
  if (half <= 2) return 'a day or two';
  if (half <= 4) return 'a few days';
  if (half <= 10) return 'about a week';
  if (half <= 17) return 'a couple of weeks';
  return 'a few weeks';
}

// "around Sunday", "around Sat 12"; today and tomorrow need no "around" (the note gives the range).
function around(dateISO: string, todayISO: string): string {
  const day = formatRelativeDay(dateISO, todayISO);
  return day === 'Today' || day === 'Tomorrow' ? day.toLowerCase() : `around ${day}`;
}

// The banner while a storm is under way, or once it runs past its usual length.
export function getStormDayBanner(overdue: boolean): string {
  return overdue ? 'This storm is lasting longer than usual.' : 'Storm under way. Take it easy.';
}

// The banner's storm news, or null while the next storm is still far off.
export function getStormBanner(next: NextStorm, todayISO: string): StormBanner | null {
  if (next.late) {
    return { message: 'Your storm is taking its time.', note: `It may come ${around(next.expected, todayISO)}.` };
  }
  const daysUntil = daysBetween(todayISO, next.expected);
  if (daysUntil > STORM_INCOMING_DAYS) return null;
  return {
    message: daysUntil <= 0 ? 'Your storm may roll in today.' : `Your storm may roll in ${around(next.expected, todayISO)}.`,
    note: `Give or take ${rangeWords(next)}.`,
  };
}
