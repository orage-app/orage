import { CycleStatus } from '../cycleStatus';
import { PAINTING_WEATHER } from '../../content/skies';
import { getPaintingForDate } from '../skies';
import { getDayWeather, getHomeWeather, LIGHT_RAIN, withLightRain } from '../weather';

function storm(dayOfPeriod: number): CycleStatus {
  return { kind: 'period', dayOfPeriod, overdue: false, referenceDay: 1 };
}

function cycle(phase: 'follicular' | 'ovulation' | 'luteal', stage: 'early' | 'mid' | 'late', daysUntilExpectedPeriod = 10): CycleStatus {
  return { kind: 'cycle', phase, stage, dayWithinPhase: 1, phaseLengthInDays: 5, daysUntilExpectedPeriod, referenceDay: 1 };
}

describe('getDayWeather', () => {
  it("is the word of the painting the day shows", () => {
    const status: CycleStatus = { kind: 'period', dayOfPeriod: 1, overdue: false, referenceDay: 1 };
    const painting = getPaintingForDate('2026-06-10', 1);
    expect(getDayWeather(status, '2026-06-10')).toEqual(PAINTING_WEATHER[painting]);
  });
});

describe('getHomeWeather', () => {
  it.each([
    [storm(1), 'cloud-lightning', 'Storm'],
    [storm(3), 'cloud-lightning', 'Storm'],
    [storm(4), 'cloud-drizzle', 'Clearing'],
    [storm(6), 'cloud-drizzle', 'Clearing'],
    [cycle('follicular', 'early'), 'sunrise', 'Rising'],
    [cycle('follicular', 'mid'), 'sun', 'High energy'],
    [cycle('ovulation', 'mid'), 'sun', 'High energy'],
    [cycle('luteal', 'early'), 'cloud-sun', 'Steady'],
    [cycle('luteal', 'mid', 2), 'cloud-lightning', 'Storm incoming'],
    [{ kind: 'late', daysLate: 2, referenceDay: 30 } as CycleStatus, 'cloud', 'Overcast'],
  ])('%j → %s %s', (status, icon, label) => {
    expect(getHomeWeather(status)).toEqual({ icon, label });
  });
});

describe('withLightRain', () => {
  it('turns a marked day into light rain', () => {
    const status = cycle('luteal', 'mid');
    expect(withLightRain(getHomeWeather(status), status, true)).toEqual(LIGHT_RAIN);
  });

  it('leaves unmarked days and storm days alone', () => {
    const status = cycle('follicular', 'early');
    expect(withLightRain(getHomeWeather(status), status, false)).toEqual(getHomeWeather(status));
    expect(withLightRain(getDayWeather(storm(2), '2026-06-10'), storm(2), true)).toEqual(getDayWeather(storm(2), '2026-06-10'));
  });
});
