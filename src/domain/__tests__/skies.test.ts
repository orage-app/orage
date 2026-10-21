import { createHash } from 'crypto';
import { readFileSync } from 'fs';
import { join } from 'path';
import { glyphs } from '../../components/icons/glyphs.generated';
import { LEGACY_SKY_DAYS, PAINTING_STAGES, PAINTING_WEATHER, PaintingId, SKY_DAYS, SkyStage } from '../../content/skies';
import { addDays } from '../dateMath';
import { getPaintingForDate, LIGHT_RAIN_PAINTING, repairJournalSky } from '../skies';

const ALL_PAINTINGS = Object.keys(PAINTING_WEATHER) as PaintingId[];

describe('sky table', () => {
  it('gives every reference day 1-33 at least two paintings', () => {
    for (let day = 1; day <= 33; day++) expect(SKY_DAYS[day]?.length).toBeGreaterThanOrEqual(2);
  });

  // Some files are copies of another; what counts is the picture, read from the file itself.
  it('offers every picture once, under one painting', () => {
    const pictureOf = (p: PaintingId) =>
      createHash('md5').update(readFileSync(join(__dirname, `../../../assets/illustrations/${p}.webp`))).digest('hex');
    const used = [...new Set(Object.values(SKY_DAYS).flat())];
    expect(used.every((p) => ALL_PAINTINGS.includes(p))).toBe(true);
    const usedPictures = used.map(pictureOf);
    expect(new Set(usedPictures).size).toBe(used.length);
    expect(new Set(usedPictures)).toEqual(new Set(ALL_PAINTINGS.map(pictureOf)));
  });

  it('never lists a painting twice on the same day', () => {
    for (const paintings of Object.values(SKY_DAYS)) expect(new Set(paintings).size).toBe(paintings.length);
  });

  it('gives every painting its own word, with an icon that exists', () => {
    const labels = ALL_PAINTINGS.map((p) => PAINTING_WEATHER[p].label);
    expect(new Set(labels).size).toBe(labels.length);
    for (const p of ALL_PAINTINGS) expect(glyphs).toHaveProperty(PAINTING_WEATHER[p].icon);
  });

  it('keeps to weather words', () => {
    const words = ALL_PAINTINGS.map((p) => PAINTING_WEATHER[p].label).join(' ');
    const banned = /\b(period|flow|blood|bleed\w*|menstruat\w*|uter\w*|cramp\w*|pms|estrogen|progesterone|hormon\w*|ovar\w*|egg|pregnan\w*|spotting)\b/i;
    expect(words).not.toMatch(banned);
  });

  it('keeps the legacy table whole, so old pages still find their painting', () => {
    for (let day = 1; day <= 33; day++) expect(LEGACY_SKY_DAYS[day]?.length).toBeGreaterThan(0);
  });
});

describe('getPaintingForDate', () => {
  it('always picks the same painting for a date, among its day', () => {
    const painting = getPaintingForDate('2026-09-29', 22);
    expect(SKY_DAYS[22]).toContain(painting);
    expect(getPaintingForDate('2026-09-29', 22)).toBe(painting);
  });

  it('spreads dates across a day’s paintings', () => {
    const seen = new Set(Array.from({ length: 60 }, (_, i) => getPaintingForDate(addDays('2026-01-01', i), 1)));
    expect(seen.size).toBe(SKY_DAYS[1].length);
  });

  it('refuses a reference day without paintings', () => {
    expect(() => getPaintingForDate('2026-09-29', 99)).toThrow();
  });
});

describe('repairJournalSky', () => {
  it('leaves a current sky as it is', () => {
    const sky = { painting: 'day-14-a' as const, phase: 'ovulation' as const, weather: 'Full sun' };
    expect(repairJournalSky(sky)).toBe(sky);
  });

  it('reads a legacy sky from the old table', () => {
    expect(repairJournalSky({ referenceDay: 17, variant: 1, phase: 'luteal', weather: 'Steady' }).painting).toBe('day-17-b');
  });
});

describe('sky words', () => {
  // The words the app used before each painting had its own: each still describes some sky.
  it.each(['Heavy storm', 'Peak storm', 'Storm', 'Clearing', 'Last drops', 'Rising', 'Bright', 'Full sun', 'Steady', 'Storm incoming', 'Overcast'])(
    'keeps "%s" on at least one painting',
    (word) => {
      expect(ALL_PAINTINGS.some((p) => PAINTING_WEATHER[p].label === word)).toBe(true);
    }
  );
});

describe('sky stages', () => {
  // What each reference day may show, along a storm's story: the storm builds (1-3), lets go (4-5)
  // and clears (6); dry days after; the sky gathers before the next one (26-28) and while it's late.
  const allowedOnDay = (day: number): SkyStage[] => {
    if (day <= 2) return ['peak'];
    if (day === 3) return ['peak', 'rain'];
    if (day === 4) return ['rain', 'easing'];
    if (day === 5) return ['easing', 'clearing'];
    if (day === 6) return ['clearing'];
    if (day <= 25) return ['dry'];
    if (day <= 27) return ['dry', 'gathering'];
    return ['gathering'];
  };

  // Known misfits, each an open finding (docs/TEST_FINDINGS.md): take its line out with the fix.
  const KNOWN: Record<string, string> = {
    '3 day-05-b': 'E28 Gale in the middle of a storm',
    '5 day-07-a': 'E27 Light rain on a storm day',
    '29 day-07-a': 'E27 Light rain on a late day',
    '30 day-07-a': 'E27 Light rain on a late day',
    '29 shared-backup-storm-rain': 'E22 Heavy rain on a late day',
    '30 shared-backup-storm-rain': 'E22 Heavy rain on a late day',
    '31 shared-backup-storm-rain': 'E22 Heavy rain on a late day',
    '32 shared-backup-storm-rain': 'E22 Heavy rain on a late day',
    '33 shared-backup-storm-rain': 'E22 Heavy rain on a late day',
  };

  const fits = (day: number, painting: PaintingId) =>
    PAINTING_STAGES[painting].some((stage) => allowedOnDay(day).includes(stage));

  it('gives every painting at least one stage', () => {
    for (const painting of ALL_PAINTINGS) expect(PAINTING_STAGES[painting].length).toBeGreaterThan(0);
  });

  it('keeps the light rain painting for a marked day', () => {
    expect(PAINTING_STAGES[LIGHT_RAIN_PAINTING]).toEqual(['lightRain']);
  });

  it('offers on each reference day only skies that fit its place in the story', () => {
    const misfits = Object.entries(SKY_DAYS).flatMap(([day, paintings]) =>
      paintings.filter((p) => !fits(Number(day), p)).map((p) => `${day} ${p}`)
    );
    expect(misfits.filter((m) => !KNOWN[m])).toEqual([]);
  });

  it('lists only misfits that are still there', () => {
    for (const key of Object.keys(KNOWN)) {
      const [day, painting] = key.split(' ');
      expect(SKY_DAYS[Number(day)]).toContain(painting);
      expect(fits(Number(day), painting as PaintingId)).toBe(false);
    }
  });
});
