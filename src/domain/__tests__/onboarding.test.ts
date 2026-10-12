import {
  deriveInitialPeriodEndDate,
  getOnboardingCycle,
  getOnboardingSettings,
  getOnboardingStartBounds,
  previousOnboardingStep,
} from '../onboarding';

describe('deriveInitialPeriodEndDate', () => {
  it('leaves the end date unset when the estimate lands today', () => {
    expect(deriveInitialPeriodEndDate('2026-03-01', 5, '2026-03-05')).toBeUndefined();
  });

  it('leaves the end date unset when the estimate is still in the future', () => {
    expect(deriveInitialPeriodEndDate('2026-03-01', 5, '2026-03-03')).toBeUndefined();
  });

  it('applies the estimated end date once it is in the past', () => {
    expect(deriveInitialPeriodEndDate('2026-03-01', 5, '2026-03-06')).toBe('2026-03-05');
  });

  it('applies the estimated end date well after it has passed', () => {
    expect(deriveInitialPeriodEndDate('2026-01-01', 5, '2026-03-01')).toBe('2026-01-05');
  });
});

describe('getOnboardingStartBounds', () => {
  it('allows today back to the longest cycle, nothing in the future', () => {
    expect(getOnboardingStartBounds('2026-03-01')).toEqual({ min: '2025-09-03', max: '2026-03-01' }); // 180 days
  });
});

describe('getOnboardingCycle', () => {
  const today = '2026-10-10';

  it('keeps the calendar end on or after the start', () => {
    expect(getOnboardingCycle(true, '2026-09-01', '2026-09-05', 5, today)).toEqual({
      periodStartDate: '2026-09-01',
      periodEndDate: '2026-09-05',
    });
    expect(getOnboardingCycle(true, '2026-09-01', '2026-09-01', 5, today)).toEqual({
      periodStartDate: '2026-09-01',
      periodEndDate: '2026-09-01',
    });
  });

  it('drops a calendar end before the start', () => {
    expect(getOnboardingCycle(true, '2026-09-26', '2026-09-05', 5, today)).toEqual({ periodStartDate: '2026-09-26' });
  });

  it('keeps "Not ended yet"', () => {
    expect(getOnboardingCycle(true, '2026-10-08', undefined, 5, today)).toEqual({ periodStartDate: '2026-10-08' });
  });

  it('estimates the end of a rough start, ignoring any calendar end', () => {
    expect(getOnboardingCycle(false, '2026-09-26', '2026-09-05', 5, today)).toEqual({
      periodStartDate: '2026-09-26',
      periodEndDate: '2026-09-30',
    });
  });
});

describe('previousOnboardingStep', () => {
  it('steps back through the questions, and not past Welcome', () => {
    expect(previousOnboardingStep('welcome', 'start')).toBeUndefined();
    expect(previousOnboardingStep('start', 'start')).toBe('welcome');
    expect(previousOnboardingStep('start-approx', 'start')).toBe('start');
    expect(previousOnboardingStep('cycle', 'start')).toBe('duration');
  });

  it('returns from the storm length to the start screen that gave the date', () => {
    expect(previousOnboardingStep('duration', 'start')).toBe('start');
    expect(previousOnboardingStep('duration', 'start-approx')).toBe('start-approx');
  });
});

describe('getOnboardingSettings', () => {
  it('saves the answers', () => {
    expect(getOnboardingSettings(32, 6, false)).toEqual({ averageCycleLength: 32, averagePeriodLength: 6 });
  });

  it('"It varies a lot" starts from ~29 days and says so', () => {
    expect(getOnboardingSettings(45, 6, true)).toEqual({ averageCycleLength: 29, averagePeriodLength: 6, cycleVaries: true });
  });
});
