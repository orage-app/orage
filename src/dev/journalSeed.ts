// Dev only: fills the journal with plausible past pages so the arrows, read-only pages and
// Forecast taps can be tried on a fresh install.
import { MOOD_ICONS } from '../content/moodIcons';
import { addDays } from '../domain/dateMath';
import { getDayStatus, getStatusPhase } from '../domain/forecast';
import { MAX_MOODS } from '../domain/journal';
import { CurrentCycle, CycleRecord, CycleSettings, DayLog } from '../domain/types';
import { getDayPainting } from '../domain/skies';
import { getDayWeather } from '../domain/weather';

export const SAMPLE_DAYS = 21;

const SAMPLE_NOTES = [
  'Woke up feeling light and ready to go...',
  'Slow morning, a long walk helped.',
  'Clear head today, got a lot done.',
  'Wanted to stay under a blanket all day.',
  'Restless evening, could not settle.',
];

const NO_PAGE_CHANCE = 0.25; // a gap in the journal
const SKIPPED_CHANCE = 0.1;
const NOTE_CHANCE = 0.6;

// Pages for the `days` days before today (today is left for the real flow), light rain days
// with the light rain sky. `random` returns [0, 1), injectable for tests.
export function buildSampleJournal(
  settings: CycleSettings,
  currentCycle: CurrentCycle,
  history: CycleRecord[],
  todayISO: string,
  random: () => number = Math.random,
  { days = SAMPLE_DAYS, lightRainDays = [] }: { days?: number; lightRainDays?: string[] } = {}
): DayLog[] {
  const pick = <T>(items: T[]) => items[Math.floor(random() * items.length)];
  const logs: DayLog[] = [];

  for (let daysAgo = days; daysAgo >= 1; daysAgo--) {
    const date = addDays(todayISO, -daysAgo);
    const roll = random();
    if (roll < NO_PAGE_CHANCE) continue;
    if (roll < NO_PAGE_CHANCE + SKIPPED_CHANCE) {
      logs.push({ date, skipped: true });
      continue;
    }

    const { status } = getDayStatus(settings, currentCycle, history, date, todayISO);
    const lightRain = lightRainDays.includes(date);
    const moodCount = 1 + Math.floor(random() * MAX_MOODS);
    const pool = MOOD_ICONS.map((icon) => icon.id);
    const mood = Array.from({ length: moodCount }, () => pool.splice(Math.floor(random() * pool.length), 1)[0]);

    logs.push({
      date,
      sky: {
        painting: getDayPainting(date, status, lightRain),
        phase: getStatusPhase(status),
        weather: getDayWeather(status, date, lightRain).label,
      },
      mood,
      ...(random() < NOTE_CHANCE && { notes: pick(SAMPLE_NOTES) }),
    });
  }
  return logs;
}
