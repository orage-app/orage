import { daysBetween } from './dateMath';
import type { NextStorm } from './forecast';
import { STORM_INCOMING_DAYS } from './weather';

// How Home words the next storm (docs/features/forecast.md §9; TEST_FINDINGS P4, E30, E34): one
// short line counting down, "in ~3 days", "~2 days", "tomorrow", then "today" from its expected
// day until it comes or runs late (its range stays in the background). Late, it never counts days.

// The banner while a storm is under way, or once it runs past its usual length.
export function getStormDayBanner(overdue: boolean): string {
  return overdue ? 'A longer storm than usual.' : 'Storm under way. Take it easy.';
}

// The banner's storm news, or null while the next storm is still far off.
export function getStormBanner(next: NextStorm, todayISO: string): string | null {
  if (next.late) return 'Your storm is running late.';
  if (next.due) return 'Storm likely today.';
  const daysUntil = daysBetween(todayISO, next.expected);
  if (daysUntil > STORM_INCOMING_DAYS) return null;
  if (daysUntil <= 0) return 'Storm likely today.';
  if (daysUntil === 1) return 'Storm likely tomorrow.';
  return `Storm expected in ~${daysUntil} days.`;
}
