import { CycleStatus } from '../cycleStatus';
import { NextStorm } from '../forecast';
import { getHomeBanner, getHomeStrip, HOME_STRIP_DAYS } from '../home';

const today = '2026-05-10';
const next = (expected: string, late = false): NextStorm => ({ expected, earliest: expected, latest: expected, late, due: false });
const storm = (overdue = false): CycleStatus => ({ kind: 'period', dayOfPeriod: 3, overdue, referenceDay: 3 });
const dry: CycleStatus = {
  kind: 'cycle',
  phase: 'follicular',
  dayWithinPhase: 3,
  phaseLengthInDays: 8,
  stage: 'early',
  daysUntilExpectedPeriod: 15,
  referenceDay: 8,
};
const late: CycleStatus = { kind: 'late', daysLate: 2, referenceDay: 30 };

describe('getHomeBanner', () => {
  it('puts a storm day first, even when marked light rain', () => {
    expect(getHomeBanner(storm(), next('2026-06-01'), today, true)).toEqual({ message: 'Storm under way. Take it easy.', icon: 'cloud-lightning' });
    expect(getHomeBanner(storm(true), next('2026-06-01'), today, false).message).toBe('A longer storm than usual.');
  });

  it('then a day marked light rain, before storm news', () => {
    expect(getHomeBanner(dry, next('2026-05-11'), today, true)).toEqual({ message: 'Light rain today, not a storm.', icon: 'cloud-drizzle' });
  });

  it('then the next storm, or that it is late', () => {
    expect(getHomeBanner(dry, next('2026-05-11'), today, false)).toEqual({ message: 'Storm likely tomorrow.', icon: 'cloud-lightning' });
    expect(getHomeBanner(late, next('2026-05-13', true), today, false)).toEqual({ message: 'Your storm is running late.', icon: 'cloud' });
  });

  it('else asks, with the icon of today’s sky', () => {
    expect(getHomeBanner(dry, next('2026-06-01'), today, false).message).toBe('How is the weather today?');
  });
});

describe('getHomeStrip', () => {
  const settings = { averageCycleLength: 28, averagePeriodLength: 5 };
  const currentCycle = { periodStartDate: '2026-05-01', periodEndDate: '2026-05-05' };

  it('shows today and the next days, light rain only on today', () => {
    const strip = getHomeStrip(settings, currentCycle, [], today, dry, true);
    expect(strip).toHaveLength(HOME_STRIP_DAYS);
    expect(strip.map((d) => d.label)).toEqual(['Today', 'Tomorrow', 'Tuesday']);
    expect(strip[0].weather.label).toBe('Light rain');
    expect(strip[1].weather.label).not.toBe('Light rain');
  });
});
