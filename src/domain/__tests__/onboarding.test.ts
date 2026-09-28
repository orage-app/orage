import { deriveInitialPeriodEndDate, getOnboardingStartBounds } from '../onboarding';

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
    expect(getOnboardingStartBounds('2026-03-01')).toEqual({ min: '2026-01-01', max: '2026-03-01' });
  });
});
