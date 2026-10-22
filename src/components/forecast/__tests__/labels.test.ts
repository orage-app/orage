import { dayA11yLabel, journalLink } from '../labels';
import { buildSkippedLog } from '../../../domain/journal';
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

// TEST_FINDINGS E31, E40: the list marks no page (only the calendar's dot does), but a page still opens.
describe('journalLink', () => {
  const today = '2026-05-10';
  const logs = { '2026-05-08': { date: '2026-05-08', notes: 'Calm' }, '2026-05-09': buildSkippedLog('2026-05-09') };

  it('a written page opens', () => {
    expect(journalLink('2026-05-08', today, logs)).toMatchObject({ canOpen: true, hasPage: true, label: 'Open the journal page' });
    expect(journalLink('2026-05-07', today, logs)).toMatchObject({ canOpen: false, hasPage: false });
  });

  it('a rested page still opens', () => {
    expect(journalLink('2026-05-09', today, logs)).toMatchObject({ canOpen: true, hasPage: true, label: 'Open the journal page' });
  });
});
