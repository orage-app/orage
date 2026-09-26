import type { ImageSourcePropType } from 'react-native';
import { getJSON, setJSON } from '../store/storage';

const ILLUSTRATIONS: Record<number, ImageSourcePropType[]> = {
  1: [require('../../assets/illustrations/shared-backup-storm-rain.webp'), require('../../assets/illustrations/day-01-a.webp'), require('../../assets/illustrations/day-01-b.webp'), require('../../assets/illustrations/day-01-c.webp')],
  2: [require('../../assets/illustrations/shared-backup-storm-rain.webp'), require('../../assets/illustrations/day-02-a.webp'), require('../../assets/illustrations/day-02-b.webp')],
  3: [require('../../assets/illustrations/shared-backup-storm-rain.webp'), require('../../assets/illustrations/day-03-a.webp'), require('../../assets/illustrations/day-03-b.webp')],
  4: [require('../../assets/illustrations/shared-backup-soft-rain.webp'), require('../../assets/illustrations/day-04-a.webp'), require('../../assets/illustrations/day-04-b.webp')],
  5: [require('../../assets/illustrations/shared-backup-soft-rain.webp'), require('../../assets/illustrations/day-05-a.webp'), require('../../assets/illustrations/day-05-b.webp')],
  6: [require('../../assets/illustrations/shared-backup-clearing-sky.webp'), require('../../assets/illustrations/day-06-a.webp'), require('../../assets/illustrations/day-06-b.webp')],
  7: [require('../../assets/illustrations/shared-backup-pastel-sun.webp'), require('../../assets/illustrations/day-07-a.webp'), require('../../assets/illustrations/day-07-b.webp')],
  8: [require('../../assets/illustrations/shared-backup-pastel-sun.webp'), require('../../assets/illustrations/day-08-a.webp'), require('../../assets/illustrations/day-08-b.webp')],
  9: [require('../../assets/illustrations/day-09.webp')],
  10: [require('../../assets/illustrations/day-10.webp')],
  11: [require('../../assets/illustrations/day-11.webp')],
  12: [require('../../assets/illustrations/day-12.webp')],
  13: [require('../../assets/illustrations/day-13-a.webp'), require('../../assets/illustrations/day-13-b.webp'), require('../../assets/illustrations/day-13-c.webp')],
  14: [require('../../assets/illustrations/day-14-a.webp'), require('../../assets/illustrations/day-14-b.webp')],
  15: [require('../../assets/illustrations/day-15-a.webp'), require('../../assets/illustrations/day-15-b.webp')],
  16: [require('../../assets/illustrations/day-16-a.webp'), require('../../assets/illustrations/day-16-b.webp')],
  17: [require('../../assets/illustrations/day-17-a.webp'), require('../../assets/illustrations/day-17-b.webp')],
  18: [require('../../assets/illustrations/day-18-a.webp'), require('../../assets/illustrations/day-18-b.webp'), require('../../assets/illustrations/day-18-c.webp')],
  19: [require('../../assets/illustrations/shared-backup-dusk.webp'), require('../../assets/illustrations/day-19-a.webp'), require('../../assets/illustrations/day-19-b.webp')],
  20: [require('../../assets/illustrations/shared-backup-dusk.webp'), require('../../assets/illustrations/day-20-a.webp'), require('../../assets/illustrations/day-20-b.webp')],
  21: [require('../../assets/illustrations/day-21-a.webp'), require('../../assets/illustrations/shared-backup-dusk.webp'), require('../../assets/illustrations/day-21-b.webp')],
  22: [require('../../assets/illustrations/day-22-a.webp'), require('../../assets/illustrations/day-22-b.webp'), require('../../assets/illustrations/day-22-c.webp')],
  23: [require('../../assets/illustrations/shared-backup-soft-rain.webp'), require('../../assets/illustrations/day-23-a.webp'), require('../../assets/illustrations/day-23-b.webp'), require('../../assets/illustrations/day-23-c.webp')],
  24: [require('../../assets/illustrations/shared-backup-soft-rain.webp'), require('../../assets/illustrations/day-24-a.webp'), require('../../assets/illustrations/day-24-b.webp')],
  25: [require('../../assets/illustrations/day-25-a.webp'), require('../../assets/illustrations/day-25-b.webp')],
  26: [require('../../assets/illustrations/day-26-a.webp'), require('../../assets/illustrations/day-26-b.webp')],
  27: [require('../../assets/illustrations/day-27-a.webp'), require('../../assets/illustrations/day-27-b.webp')],
  28: [require('../../assets/illustrations/day-28-a.webp'), require('../../assets/illustrations/day-28-b.webp'), require('../../assets/illustrations/day-28-c.webp')],
  29: [require('../../assets/illustrations/shared-backup-clearing-sky.webp'), require('../../assets/illustrations/shared-backup-lightning.webp'), require('../../assets/illustrations/shared-backup-lightning-2.webp'), require('../../assets/illustrations/shared-backup-storm-rain.webp')],
  30: [require('../../assets/illustrations/shared-backup-clearing-sky.webp'), require('../../assets/illustrations/shared-backup-lightning.webp'), require('../../assets/illustrations/shared-backup-lightning-2.webp'), require('../../assets/illustrations/shared-backup-storm-rain.webp')],
  31: [require('../../assets/illustrations/shared-backup-lightning.webp'), require('../../assets/illustrations/shared-backup-lightning-2.webp'), require('../../assets/illustrations/shared-backup-storm-rain.webp')],
  32: [require('../../assets/illustrations/shared-backup-lightning.webp'), require('../../assets/illustrations/shared-backup-lightning-2.webp'), require('../../assets/illustrations/shared-backup-storm-rain.webp')],
  33: [require('../../assets/illustrations/shared-backup-lightning.webp'), require('../../assets/illustrations/shared-backup-lightning-2.webp'), require('../../assets/illustrations/shared-backup-storm-rain.webp')],
};

function pickVariantIndex(count: number): number {
  return Math.floor(Math.random() * count);
}

// Persists the chosen variant per specific calendar date (not per day-of-year), so it stays
// stable across app opens on the same day but re-randomizes next time this reference day
// recurs in a future cycle.
function getPersistedVariantIndex(date: string, referenceDay: number, count: number): number {
  const key = `illustrationVariant:${date}`;
  const cached = getJSON<{ referenceDay: number; index: number }>(key);
  if (cached && cached.referenceDay === referenceDay && cached.index < count) {
    return cached.index;
  }
  const index = pickVariantIndex(count);
  setJSON(key, { referenceDay, index });
  return index;
}

export function getIllustrationForDate(date: string, referenceDay: number): ImageSourcePropType {
  const variants = ILLUSTRATIONS[referenceDay];
  if (!variants || variants.length === 0) {
    throw new Error(`No illustration registered for reference day ${referenceDay}`);
  }
  if (variants.length === 1) return variants[0];

  const index = getPersistedVariantIndex(date, referenceDay, variants.length);
  return variants[index];
}

// Index of the variant getIllustrationForDate shows for this date, so it can be saved.
export function getIllustrationVariantForDate(date: string, referenceDay: number): number {
  const count = ILLUSTRATIONS[referenceDay]?.length ?? 0;
  return count > 1 ? getPersistedVariantIndex(date, referenceDay, count) : 0;
}

// A specific variant, e.g. the sky saved on a journal page. Falls back to the first one.
export function getIllustration(referenceDay: number, variant: number): ImageSourcePropType {
  const variants = ILLUSTRATIONS[referenceDay];
  if (!variants || variants.length === 0) {
    throw new Error(`No illustration registered for reference day ${referenceDay}`);
  }
  return variants[variant] ?? variants[0];
}
