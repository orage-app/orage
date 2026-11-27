import { isGuestPainting, LEGACY_SKY_DAYS, PAINTING_WEATHER, PaintingId, SKY_DAYS } from '../content/skies';
import { t } from '../i18n';
import type { CycleStatus } from './cycleStatus';
import { JournalSky, Phase } from './types';
import type { DayWeather } from './weather';

// FNV-1a over the date string: the same date always lands on the same painting, and neighbouring
// dates spread across a day's paintings.
export function hashDate(dateISO: string): number {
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

// A day marked "Light rain" on Home's Update sheet shows this painting instead.
export const LIGHT_RAIN_PAINTING: PaintingId = 'day-07-a';

// The painting a day shows: its own, or the light rain one when marked (storm days keep theirs;
// the mark never changes the cycle).
export function getDayPainting(dateISO: string, status: CycleStatus, isLightRain: boolean): PaintingId {
  return isLightRain && status.kind !== 'period' ? LIGHT_RAIN_PAINTING : getPaintingForDate(dateISO, status.referenceDay);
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

// The credit Home shows under a guest artist's sky ("Sky painted by …"), or null for Orage's own.
export function getSkyCredit(painting: PaintingId): string | null {
  return isGuestPainting(painting) ? t('home.skyCredit', { artist: t(`skyArtist.${painting}`) }) : null;
}
