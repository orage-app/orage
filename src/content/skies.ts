import type { DayWeather, WeatherIcon } from '../domain/weather';
import { t } from '../i18n';

// Every sky painting in assets/illustrations, by file name. Each one has its own word and icon,
// so what a day says always matches the painting it shows (Forecast, journal, Home's sky).
export type PaintingId =
  | 'shared-backup-clearing-sky'
  | 'shared-backup-dusk'
  | 'shared-backup-lightning'
  | 'shared-backup-lightning-2'
  | 'shared-backup-pastel-sun'
  | 'shared-backup-soft-rain'
  | 'shared-backup-storm-rain'
  | 'day-01-a'
  | 'day-01-b'
  | 'day-01-c'
  | 'day-02-a'
  | 'day-02-b'
  | 'day-03-a'
  | 'day-03-b'
  | 'day-04-a'
  | 'day-04-b'
  | 'day-05-a'
  | 'day-05-b'
  | 'day-06-a'
  | 'day-06-b'
  | 'day-07-a'
  | 'day-07-b'
  | 'day-08-a'
  | 'day-08-b'
  | 'day-09'
  | 'day-10'
  | 'day-11'
  | 'day-12'
  | 'day-13-a'
  | 'day-13-b'
  | 'day-13-c'
  | 'day-14-a'
  | 'day-14-b'
  | 'day-15-a'
  | 'day-15-b'
  | 'day-16-a'
  | 'day-16-b'
  | 'day-17-a'
  | 'day-17-b'
  | 'day-18-a'
  | 'day-18-b'
  | 'day-18-c'
  | 'day-19-a'
  | 'day-19-b'
  | 'day-20-a'
  | 'day-20-b'
  | 'day-21-a'
  | 'day-21-b'
  | 'day-22-a'
  | 'day-22-b'
  | 'day-22-c'
  | 'day-23-a'
  | 'day-23-b'
  | 'day-23-c'
  | 'day-24-a'
  | 'day-24-b'
  | 'day-25-a'
  | 'day-25-b'
  | 'day-26-a'
  | 'day-26-b'
  | 'day-27-a'
  | 'day-27-b'
  | 'day-28-a'
  | 'day-28-b'
  | 'day-28-c'
  | 'guest-sea';

const PAINTING_ICONS: Record<PaintingId, WeatherIcon> = {
  'shared-backup-clearing-sky': 'sunrise',
  'shared-backup-dusk': 'cloud',
  'shared-backup-lightning': 'cloud-lightning',
  'shared-backup-lightning-2': 'cloud-lightning',
  'shared-backup-pastel-sun': 'sun',
  'shared-backup-soft-rain': 'cloud-drizzle',
  'shared-backup-storm-rain': 'cloud-rain',
  'day-01-a': 'cloud-lightning',
  'day-01-b': 'cloud-rain',
  'day-01-c': 'cloud-lightning',
  'day-02-a': 'cloud-lightning',
  'day-02-b': 'cloud-lightning',
  'day-03-a': 'cloud-rain',
  'day-03-b': 'cloud-rain',
  'day-04-a': 'cloud-rain',
  'day-04-b': 'cloud-drizzle',
  'day-05-a': 'cloud',
  'day-05-b': 'wind',
  'day-06-a': 'sunrise',
  'day-06-b': 'sunrise',
  'day-07-a': 'cloud-drizzle',
  'day-07-b': 'cloud-sun',
  'day-08-a': 'cloud-sun',
  'day-08-b': 'sun',
  'day-09': 'sunrise',
  'day-10': 'wind',
  'day-11': 'cloud-sun',
  'day-12': 'cloud-drizzle',
  'day-13-a': 'sun',
  'day-13-b': 'cloud',
  'day-13-c': 'cloud',
  'day-14-a': 'sun',
  'day-14-b': 'sun',
  'day-15-a': 'sun',
  'day-15-b': 'sun',
  'day-16-a': 'sun',
  'day-16-b': 'sun',
  'day-17-a': 'cloud-sun',
  'day-17-b': 'cloud-lightning',
  'day-18-a': 'sunrise',
  'day-18-b': 'cloud-sun',
  'day-18-c': 'sunrise',
  'day-19-a': 'cloud-sun',
  'day-19-b': 'cloud-sun',
  'day-20-a': 'sunrise',
  'day-20-b': 'sunrise',
  'day-21-a': 'cloud-sun',
  'day-21-b': 'cloud-sun',
  'day-22-a': 'cloud-sun',
  'day-22-b': 'sunrise',
  'day-22-c': 'cloud',
  'day-23-a': 'sunrise',
  'day-23-b': 'sun',
  'day-23-c': 'cloud',
  'day-24-a': 'cloud-rain',
  'day-24-b': 'cloud-sun',
  'day-25-a': 'sun',
  'day-25-b': 'cloud',
  'day-26-a': 'cloud',
  'day-26-b': 'cloud',
  'day-27-a': 'cloud',
  'day-27-b': 'cloud-sun',
  'day-28-a': 'sunrise',
  'day-28-b': 'cloud-moon',
  'day-28-c': 'cloud-drizzle',
  'guest-sea': 'cloud',
};

// Each painting's word, in the app's language (the sky.* keys in src/i18n): read when shown, so a
// change of language changes every word, saved journal pages included.
export const PAINTING_WEATHER: Record<PaintingId, DayWeather> = Object.fromEntries(
  (Object.keys(PAINTING_ICONS) as PaintingId[]).map((painting) => [
    painting,
    {
      icon: PAINTING_ICONS[painting],
      get label() {
        return t(`sky.${painting}`);
      },
    },
  ])
) as Record<PaintingId, DayWeather>;

// Where each painting sits in the story of a storm, not what it looks like: peak, rain, easing and
// clearing on the way through one; gathering before one; lightRain for a day the person marks;
// dry for everything else. A few belong both before and just after a storm (Gale, Damp air). Set
// with the user from the paintings (2026-10-21); the story tests check every day's sky against it.
export type SkyStage = 'peak' | 'rain' | 'easing' | 'clearing' | 'gathering' | 'lightRain' | 'dry';

export const PAINTING_STAGES: Record<PaintingId, readonly SkyStage[]> = {
  'shared-backup-clearing-sky': ['clearing'],
  'shared-backup-dusk': ['dry'],
  'shared-backup-lightning': ['gathering'],
  'shared-backup-lightning-2': ['gathering'],
  'shared-backup-pastel-sun': ['dry'],
  'shared-backup-soft-rain': ['easing'],
  'shared-backup-storm-rain': ['peak'],
  'day-01-a': ['peak'],
  'day-01-b': ['peak'],
  'day-01-c': ['peak'],
  'day-02-a': ['peak'],
  'day-02-b': ['easing'],
  'day-03-a': ['rain'],
  'day-03-b': ['rain'],
  'day-04-a': ['peak'],
  'day-04-b': ['easing'],
  'day-05-a': ['clearing'],
  'day-05-b': ['gathering', 'clearing'],
  'day-06-a': ['clearing'],
  'day-06-b': ['clearing'],
  'day-07-a': ['lightRain'],
  'day-07-b': ['dry'],
  'day-08-a': ['dry'],
  'day-08-b': ['dry'],
  'day-09': ['dry'],
  'day-10': ['gathering'],
  'day-11': ['dry'],
  'day-12': ['lightRain'],
  'day-13-a': ['dry'],
  'day-13-b': ['dry'],
  'day-13-c': ['dry'],
  'day-14-a': ['dry'],
  'day-14-b': ['dry'],
  'day-15-a': ['dry'],
  'day-15-b': ['dry'],
  'day-16-a': ['dry'],
  'day-16-b': ['dry'],
  'day-17-a': ['dry'],
  'day-17-b': ['gathering'],
  'day-18-a': ['dry'],
  'day-18-b': ['dry'],
  'day-18-c': ['dry'],
  'day-19-a': ['dry'],
  'day-19-b': ['dry'],
  'day-20-a': ['dry'],
  'day-20-b': ['dry'],
  'day-21-a': ['dry'],
  'day-21-b': ['dry'],
  'day-22-a': ['dry'],
  'day-22-b': ['dry'],
  'day-22-c': ['dry'],
  'day-23-a': ['dry'],
  'day-23-b': ['dry'],
  'day-23-c': ['dry'],
  'day-24-a': ['gathering'],
  'day-24-b': ['dry'],
  'day-25-a': ['dry'],
  'day-25-b': ['dry'],
  'day-26-a': ['gathering'],
  'day-26-b': ['gathering'],
  'day-27-a': ['dry'],
  'day-27-b': ['dry'],
  'day-28-a': ['dry'],
  'day-28-b': ['dry'],
  'day-28-c': ['gathering', 'clearing'],
  'guest-sea': ['dry'],
};

// The paintings each reference day can show (days 1-28 of a 28-day cycle, stretched onto longer
// or shorter ones; 29-33 once the storm is late). Every painting on a day fits its meaning:
// 1-2 the storm's peak, 3 rain, 4 easing, 5 a storm's last day (easing or clearing), 6-8 rising,
// 9-13 bright, 14-16 full sun, 17-24 steady, 25-28 storm incoming, 29-33 storm late. A storm's
// days are spread over 1-5 by its length (getStormReferenceDay), so each of them holds one step of
// the story and the words never go back (TEST_FINDINGS E21, E29, E35). A painting can sit on more
// than one day. The light rain painting sits on none: it shows only on a day the person marks (E27).
// Four files are copies of another (day-01-a, day-12, day-13-b, day-26-b): they keep their word
// for pages saved with them, but no day offers them, so a picture never shows under two words.
// A guest artist's sky sits alone on its day, so it shows whenever that day comes: the sea on
// day 13, spring's last day, which every cycle shows (spring's first and last days are never
// skipped; only a one-day spring, 13 days or fewer after the storm, has no day 13). A bright midday sea (user, 2026-11-27: too sunny for a storm's end, its blue clashed
// with autumn). Day 13's other paintings already sit on days 7, 9 and 10.
export const SKY_DAYS: Record<number, PaintingId[]> = {
  1: ['shared-backup-storm-rain', 'day-01-b', 'day-01-c'],
  2: ['shared-backup-storm-rain', 'day-02-a', 'day-04-a'],
  3: ['day-03-a', 'day-03-b'],
  4: ['day-02-b', 'day-04-b', 'shared-backup-soft-rain'],
  5: ['day-04-b', 'shared-backup-soft-rain', 'day-05-a'],
  6: ['shared-backup-clearing-sky', 'day-06-a', 'day-06-b', 'day-05-a'],
  7: ['shared-backup-pastel-sun', 'day-07-b', 'day-09'],
  8: ['shared-backup-pastel-sun', 'day-08-b', 'day-11'],
  9: ['day-07-b', 'day-25-a'],
  10: ['day-13-a', 'day-11'],
  11: ['day-19-a', 'day-08-b'],
  12: ['day-23-b', 'shared-backup-pastel-sun'],
  13: ['guest-sea'],
  14: ['day-14-a', 'day-14-b'],
  15: ['day-15-a', 'day-15-b'],
  16: ['day-16-a', 'day-16-b'],
  17: ['day-17-a', 'day-18-b'],
  18: ['day-18-a', 'day-18-c'],
  19: ['shared-backup-dusk', 'day-19-b', 'day-20-a'],
  20: ['shared-backup-dusk', 'day-20-b', 'day-08-a'],
  21: ['day-21-a', 'day-21-b', 'day-22-c'],
  22: ['day-22-a', 'day-22-b', 'day-22-c'],
  23: ['day-23-a', 'day-27-b', 'day-28-a'],
  24: ['day-24-b', 'day-27-a', 'day-23-c'],
  25: ['day-13-c', 'day-25-b', 'day-23-c'],
  26: ['day-26-a', 'day-28-c', 'day-28-b'],
  27: ['day-10', 'day-24-a', 'day-26-a', 'day-05-b'],
  28: ['day-17-b', 'shared-backup-lightning', 'shared-backup-lightning-2'],
  29: ['shared-backup-lightning', 'shared-backup-lightning-2', 'day-17-b'],
  30: ['shared-backup-lightning', 'shared-backup-lightning-2', 'day-17-b'],
  31: ['shared-backup-lightning', 'shared-backup-lightning-2', 'day-17-b'],
  32: ['shared-backup-lightning', 'shared-backup-lightning-2', 'day-17-b'],
  33: ['shared-backup-lightning', 'shared-backup-lightning-2', 'day-17-b'],
};

// The table before the sky re-sort (September 2026). Pages saved before it hold a reference
// day and an index into this table; repairJournalSky turns them into a painting. Never edit.
export const LEGACY_SKY_DAYS: Record<number, PaintingId[]> = {
  1: ['shared-backup-storm-rain', 'day-01-a', 'day-01-b', 'day-01-c'],
  2: ['shared-backup-storm-rain', 'day-02-a', 'day-02-b'],
  3: ['shared-backup-storm-rain', 'day-03-a', 'day-03-b'],
  4: ['shared-backup-soft-rain', 'day-04-a', 'day-04-b'],
  5: ['shared-backup-soft-rain', 'day-05-a', 'day-05-b'],
  6: ['shared-backup-clearing-sky', 'day-06-a', 'day-06-b'],
  7: ['shared-backup-pastel-sun', 'day-07-a', 'day-07-b'],
  8: ['shared-backup-pastel-sun', 'day-08-a', 'day-08-b'],
  9: ['day-09'],
  10: ['day-10'],
  11: ['day-11'],
  12: ['day-12'],
  13: ['day-13-a', 'day-13-b', 'day-13-c'],
  14: ['day-14-a', 'day-14-b'],
  15: ['day-15-a', 'day-15-b'],
  16: ['day-16-a', 'day-16-b'],
  17: ['day-17-a', 'day-17-b'],
  18: ['day-18-a', 'day-18-b', 'day-18-c'],
  19: ['shared-backup-dusk', 'day-19-a', 'day-19-b'],
  20: ['shared-backup-dusk', 'day-20-a', 'day-20-b'],
  21: ['day-21-a', 'shared-backup-dusk', 'day-21-b'],
  22: ['day-22-a', 'day-22-b', 'day-22-c'],
  23: ['shared-backup-soft-rain', 'day-23-a', 'day-23-b', 'day-23-c'],
  24: ['shared-backup-soft-rain', 'day-24-a', 'day-24-b'],
  25: ['day-25-a', 'day-25-b'],
  26: ['day-26-a', 'day-26-b'],
  27: ['day-27-a', 'day-27-b'],
  28: ['day-28-a', 'day-28-b', 'day-28-c'],
  29: ['shared-backup-clearing-sky', 'shared-backup-lightning', 'shared-backup-lightning-2', 'shared-backup-storm-rain'],
  30: ['shared-backup-clearing-sky', 'shared-backup-lightning', 'shared-backup-lightning-2', 'shared-backup-storm-rain'],
  31: ['shared-backup-lightning', 'shared-backup-lightning-2', 'shared-backup-storm-rain'],
  32: ['shared-backup-lightning', 'shared-backup-lightning-2', 'shared-backup-storm-rain'],
  33: ['shared-backup-lightning', 'shared-backup-lightning-2', 'shared-backup-storm-rain'],
};

// Paintings by guest artists (not Orage's own, so not CC0: `assets/LICENSE.md`). Home credits the
// artist under the sky while one of them shows; the name lives in the catalogs (`skyArtist.*`), as
// the artist wants to be credited.
export const GUEST_PAINTINGS = ['guest-sea'] as const satisfies readonly PaintingId[];
export type GuestPaintingId = (typeof GUEST_PAINTINGS)[number];

export function isGuestPainting(painting: PaintingId): painting is GuestPaintingId {
  return (GUEST_PAINTINGS as readonly PaintingId[]).includes(painting);
}
