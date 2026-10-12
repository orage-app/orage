import { addDays, daysBetween } from './dateMath';
import { DateBounds, LENGTH_BOUNDS } from './settings';
import { VARIES_PRIOR } from './cycleModel';
import { CurrentCycle, CycleSettings } from './types';

export type OnboardingStep = 'welcome' | 'start' | 'start-approx' | 'duration' | 'cycle';

// The step Back returns to (none from Welcome, the first). "duration" returns to whichever start
// screen supplied the date.
export function previousOnboardingStep(
  step: OnboardingStep,
  lastStartScreen: 'start' | 'start-approx'
): OnboardingStep | undefined {
  switch (step) {
    case 'welcome':
      return undefined;
    case 'start':
      return 'welcome';
    case 'start-approx':
      return 'start';
    case 'duration':
      return lastStartScreen;
    case 'cycle':
      return 'duration';
  }
}

// Starting values for the onboarding steppers; the forecast learns the real ones later.
export const ONBOARDING_DEFAULTS = { stormLength: 5, cycleLength: 28 } as const;

// Rough, not exact: a best-guess anchor is far better for the forecast than none,
// and it can be corrected in Settings until a real storm is logged.
export const APPROX_START_OPTIONS = [
  { label: 'Today', daysAgo: 0 },
  { label: 'A few days ago', daysAgo: 3 },
  { label: 'About a week ago', daysAgo: 7 },
  { label: 'About two weeks ago', daysAgo: 14 },
  { label: 'More than two weeks ago', daysAgo: 21 },
] as const;

// The last storm's start: not in the future, and no further back than the longest cycle.
export function getOnboardingStartBounds(todayISO: string): DateBounds {
  return { min: addDays(todayISO, -(LENGTH_BOUNDS.cycle.max - 1)), max: todayISO };
}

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

// The storm onboarding saves. Picked on the calendar, its end is kept only when on or after the
// start (an end left over from an earlier pick never comes before it); a rough start estimates one.
export function getOnboardingCycle(
  fromCalendar: boolean,
  periodStartDate: string,
  calendarEndDate: string | undefined,
  averagePeriodLength: number,
  todayISO: string
): CurrentCycle {
  const periodEndDate = fromCalendar
    ? calendarEndDate && calendarEndDate >= periodStartDate
      ? calendarEndDate
      : undefined
    : deriveInitialPeriodEndDate(periodStartDate, averagePeriodLength, todayISO);
  return periodEndDate ? { periodStartDate, periodEndDate } : { periodStartDate };
}

// The settings onboarding saves. "It varies a lot" starts the forecast from the population middle
// with a wide range (cycleModel VARIES_PRIOR) instead of a number the person isn't sure of.
export function getOnboardingSettings(cycleLength: number, stormLength: number, cycleVaries: boolean): CycleSettings {
  return cycleVaries
    ? { averageCycleLength: VARIES_PRIOR.length, averagePeriodLength: stormLength, cycleVaries: true }
    : { averageCycleLength: cycleLength, averagePeriodLength: stormLength };
}
