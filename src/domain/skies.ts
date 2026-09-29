import { LEGACY_SKY_DAYS, PAINTING_WEATHER, PaintingId, SKY_DAYS } from '../content/skies';
import { JournalSky, Phase } from './types';
import type { DayWeather } from './weather';

// FNV-1a over the date string: the same date always lands on the same painting, and neighbouring
// dates spread across a day's paintings.
function hashDate(dateISO: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < dateISO.length; i++) {
    hash ^= dateISO.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

// The painting a date shows, among its reference day's. Worked out from the date alone, so a
// future day in the Forecast already knows the sky (and word) it will have.
export function getPaintingForDate(dateISO: string, referenceDay: number): PaintingId {
  const paintings = SKY_DAYS[referenceDay];
  if (!paintings || paintings.length === 0) throw new Error(`No paintings for reference day ${referenceDay}`);
  return paintings[hashDate(dateISO) % paintings.length];
}

export function getPaintingWeather(painting: PaintingId): DayWeather {
  return PAINTING_WEATHER[painting];
}

// A sky saved before the re-sort: a reference day and an index into that day's old paintings.
export interface LegacyJournalSky {
  referenceDay: number;
  variant: number;
  phase: Phase | 'late';
  weather: string;
}

// Turns a legacy sky into the painting it showed; a current sky comes back as it is.
export function repairJournalSky(sky: JournalSky | LegacyJournalSky): JournalSky {
  if ('painting' in sky) return sky;
  const paintings = LEGACY_SKY_DAYS[sky.referenceDay] ?? LEGACY_SKY_DAYS[1];
  return { painting: paintings[sky.variant] ?? paintings[0], phase: sky.phase, weather: sky.weather };
}
