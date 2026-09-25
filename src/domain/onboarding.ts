import { addDays, daysBetween } from './dateMath';

// Onboarding only collects a storm *start* date, not an end date. If the estimated
// end (start + usual duration) already fell in the past, apply it so the app doesn't
// open on a false "storm still going" state; if the estimate lands today or later,
// leave it unset since the storm could genuinely still be ongoing.
export function deriveInitialPeriodEndDate(
  periodStartDate: string,
  averagePeriodLength: number,
  todayISO: string
): string | undefined {
  const estimatedEndDate = addDays(periodStartDate, averagePeriodLength - 1);
  return daysBetween(estimatedEndDate, todayISO) > 0 ? estimatedEndDate : undefined;
}
