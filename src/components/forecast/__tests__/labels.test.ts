import { dayA11yLabel } from '../labels';
import { ForecastDay } from '../../../domain/forecast';

const day: ForecastDay = {
  date: '2026-03-27',
  phase: 'luteal',
  cycleDay: 27,
  weather: { icon: 'cloud', label: 'Clouds gathering' } as ForecastDay['weather'],
  isToday: false,
};

describe('dayA11yLabel', () => {
  it('reads the day, its cycle day and weather, then its marks', () => {
    expect(dayA11yLabel(day)).toBe('Friday, March 27, day 27, Clouds gathering');
    expect(dayA11yLabel({ ...day, isToday: true }, true)).toBe('Friday, March 27, day 27, Clouds gathering, today, journal page');
  });

  it('never speaks of the storm’s range (hidden, TEST_FINDINGS P6)', () => {
    expect(dayA11yLabel({ ...day, isToday: true }, true)).not.toMatch(/possible/i);
  });
});
