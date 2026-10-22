import { daysBetween } from './dateMath';
import type { NextStorm } from './forecast';
import { STORM_INCOMING_DAYS } from './weather';
import { t } from '../i18n';

// How Home words the next storm (docs/features/forecast.md §9; TEST_FINDINGS P4, E30, E34): one
// short line counting down, "in ~3 days", "~2 days", "tomorrow", then "today" from its expected
// day until it comes or runs late (its range stays in the background). Late, it never counts days.

// The banner while a storm is under way, or once it runs past its usual length.
export function getStormDayBanner(overdue: boolean): string {
  return overdue ? t('banner.longerStorm') : t('banner.stormUnderWay');
}

// The banner's storm news, or null while the next storm is still far off.
export function getStormBanner(next: NextStorm, todayISO: string): string | null {
  if (next.late) return t('banner.stormLate');
  if (next.due) return t('banner.stormToday');
  const daysUntil = daysBetween(todayISO, next.expected);
  if (daysUntil > STORM_INCOMING_DAYS) return null;
  if (daysUntil <= 0) return t('banner.stormToday');
  if (daysUntil === 1) return t('banner.stormTomorrow');
  return t('banner.stormInDays', { count: daysUntil });
}
