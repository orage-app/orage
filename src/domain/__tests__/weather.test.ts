import { CycleStatus } from '../cycleStatus';
import { PAINTING_WEATHER } from '../../content/skies';
import { getDayPainting, getPaintingForDate, LIGHT_RAIN_PAINTING } from '../skies';
import { getDayWeather, LIGHT_RAIN } from '../weather';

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

describe('light rain', () => {
  it('shows the light rain painting and its word on a marked day', () => {
    const status = cycle('luteal', 'mid');
    expect(getDayWeather(status, '2026-06-10', true)).toEqual(LIGHT_RAIN);
    expect(getDayPainting('2026-06-10', status, true)).toBe(LIGHT_RAIN_PAINTING);
    expect(LIGHT_RAIN.label).toBe('Light rain');
  });

  it('leaves unmarked days and storm days alone', () => {
    const status = cycle('follicular', 'early');
    expect(getDayWeather(status, '2026-06-10', false)).toEqual(getDayWeather(status, '2026-06-10'));
    expect(getDayWeather(storm(2), '2026-06-10', true)).toEqual(getDayWeather(storm(2), '2026-06-10'));
  });
});
