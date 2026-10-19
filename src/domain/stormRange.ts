import { daysBetween, formatRelativeDay } from './dateMath';
import type { NextStorm } from './forecast';
import { STORM_INCOMING_DAYS } from './weather';

// How Home words the next storm (docs/features/forecast.md §9; TEST_FINDINGS P4): one short line,
// the day only (its range stays in the background). Late, it never counts the days.

// The banner while a storm is under way, or once it runs past its usual length.
export function getStormDayBanner(overdue: boolean): string {
  return overdue ? 'A longer storm than usual.' : 'Storm under way. Take it easy.';
}

// The banner's storm news, or null while the next storm is still far off.
export function getStormBanner(next: NextStorm, todayISO: string): string | null {
  if (next.late) return 'Your storm is running late.';
  const daysUntil = daysBetween(todayISO, next.expected);
  if (daysUntil > STORM_INCOMING_DAYS) return null;
  if (daysUntil <= 0) return 'Storm likely today.';
  if (daysUntil === 1) return 'Storm likely tomorrow.';
  return `Storm around ${formatRelativeDay(next.expected, todayISO)}.`;
}
