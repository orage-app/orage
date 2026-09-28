import { CycleStatus } from '../cycleStatus';
import { getDayWeather, getHomeWeather, LIGHT_RAIN, withLightRain } from '../weather';

function storm(dayOfPeriod: number): CycleStatus {
  return { kind: 'period', dayOfPeriod, overdue: false, referenceDay: 1 };
}

function cycle(phase: 'follicular' | 'ovulation' | 'luteal', stage: 'early' | 'mid' | 'late', daysUntilExpectedPeriod = 10): CycleStatus {
  return { kind: 'cycle', phase, stage, dayWithinPhase: 1, phaseLengthInDays: 5, daysUntilExpectedPeriod, referenceDay: 1 };
}

describe('getDayWeather', () => {
  it.each([
    [storm(1), 'cloud-lightning', 'Heavy storm'],
    [storm(2), 'cloud-lightning', 'Peak storm'],
    [storm(3), 'cloud-lightning', 'Storm'],
    [storm(4), 'cloud-drizzle', 'Clearing'],
    [storm(5), 'cloud-drizzle', 'Last drops'],
    [storm(8), 'cloud-drizzle', 'Last drops'],
    [cycle('follicular', 'early'), 'sunrise', 'Rising'],
    [cycle('follicular', 'mid'), 'sun', 'Bright'],
    [cycle('follicular', 'late'), 'sun', 'Bright'],
    [cycle('ovulation', 'mid'), 'sun', 'Full sun'],
    [cycle('luteal', 'early'), 'cloud-sun', 'Steady'],
    [cycle('luteal', 'mid'), 'cloud-sun', 'Steady'],
    [cycle('luteal', 'late'), 'cloud-lightning', 'Storm incoming'],
    [cycle('luteal', 'mid', 3), 'cloud-lightning', 'Storm incoming'],
    [{ kind: 'late', daysLate: 2, referenceDay: 30 } as CycleStatus, 'cloud', 'Overcast'],
  ])('%j → %s %s', (status, icon, label) => {
    expect(getDayWeather(status)).toEqual({ icon, label });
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
    expect(withLightRain(getDayWeather(storm(2)), storm(2), true)).toEqual(getDayWeather(storm(2)));
  });
});
