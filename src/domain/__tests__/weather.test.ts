import { CycleStatus } from '../cycleStatus';
import { DAY_CHIP_WORDS } from '../../content/dayChips';
import { getDayChips, getDayWeather, getHomeWeather } from '../weather';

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

describe('getDayChips', () => {
  it('gives energy, focus and mood in that order', () => {
    expect(getDayChips(cycle('follicular', 'mid'))).toEqual([
      { kind: 'energy', word: 'High' },
      { kind: 'focus', word: 'Sharp' },
      { kind: 'mood', word: 'Lifted' },
    ]);
  });

  it('keeps to weather and season words', () => {
    const banned = /\b(period|flow|blood|bleed\w*|menstruat\w*|uter\w*|cramp\w*|pms|estrogen|progesterone|hormon\w*|ovar\w*|egg|pregnan\w*|spotting)\b/i;
    expect(JSON.stringify(DAY_CHIP_WORDS)).not.toMatch(banned);
  });
});
