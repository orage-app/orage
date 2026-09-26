import { getMoodIcon } from '../../content/moodIcons';
import { MAX_MOODS } from '../../domain/journal';
import { buildSampleJournal, SAMPLE_DAYS } from '../journalSeed';

const settings = { averageCycleLength: 28, averagePeriodLength: 5 };
const currentCycle = { periodStartDate: '2026-09-26' }; // a fresh install: storm started today
const today = '2026-09-26';

// Deterministic stand-in for Math.random.
function seeded(seed = 1) {
  return () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
}

describe('buildSampleJournal', () => {
  const logs = buildSampleJournal(settings, currentCycle, [], today, seeded());

  it('only writes past days, within the sample window, oldest first', () => {
    const dates = logs.map((l) => l.date);
    expect(dates.every((d) => d < today && d >= '2026-09-05')).toBe(true);
    expect([...dates].sort()).toEqual(dates);
    expect(logs.length).toBeLessThanOrEqual(SAMPLE_DAYS);
  });

  it('leaves gaps, as a real journal would', () => {
    expect(logs.length).toBeLessThan(SAMPLE_DAYS);
  });

  it('writes full pages with a sky and 1 to 4 known moods', () => {
    for (const log of logs.filter((l) => !l.skipped)) {
      expect(log.sky).toBeDefined();
      expect(log.mood!.length).toBeGreaterThanOrEqual(1);
      expect(log.mood!.length).toBeLessThanOrEqual(MAX_MOODS);
      expect(new Set(log.mood).size).toBe(log.mood!.length);
      expect(log.mood!.every((id) => getMoodIcon(id))).toBe(true);
    }
  });

  it("captions each sky with that day's own phase", () => {
    const stormDay = buildSampleJournal(settings, currentCycle, [], today, () => 0.5).find((l) => l.date === '2026-09-25');
    expect(stormDay?.sky?.phase).toBe('luteal'); // the day before the storm, estimated back
  });
});
