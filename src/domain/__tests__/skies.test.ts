import { createHash } from 'crypto';
import { readFileSync } from 'fs';
import { join } from 'path';
import { glyphs } from '../../components/icons/glyphs.generated';
import {
  GUEST_PAINTINGS,
  isGuestPainting,
  LEGACY_SKY_DAYS,
  PAINTING_STAGES,
  PAINTING_WEATHER,
  PaintingId,
  SKY_DAYS,
  SkyStage,
} from '../../content/skies';
import { setLanguage } from '../../i18n';
import { getStatusForCycleDay } from '../cycleStatus';
import { addDays } from '../dateMath';
import { getPaintingForDate, getSkyCredit, LIGHT_RAIN_PAINTING, repairJournalSky } from '../skies';

const ALL_PAINTINGS = Object.keys(PAINTING_WEATHER) as PaintingId[];

describe('sky table', () => {
  // A guest artist's sky sits alone on its day, so it shows whenever that day comes (user, 2026-11-27).
  it('gives every reference day 1-33 at least two paintings, or one guest artist’s sky alone', () => {
    for (let day = 1; day <= 33; day++) {
      const paintings = SKY_DAYS[day] ?? [];
      if (paintings.some(isGuestPainting)) expect(paintings).toHaveLength(1);
      else expect(paintings.length).toBeGreaterThanOrEqual(2);
    }
  });

  it('shows every guest artist’s sky on a day of its own', () => {
    for (const painting of GUEST_PAINTINGS) {
      const days = Object.entries(SKY_DAYS).filter(([, paintings]) => paintings.includes(painting));
      expect(days).toEqual([[expect.any(String), [painting]]]);
    }
    expect(SKY_DAYS[13]).toEqual(['guest-sea']); // spring's last day, shown every cycle
  });

  // Spring's paintings spread over its days and short springs skip some, but never its last (13).
  // Only a one-day spring (13 days or fewer after the storm, e.g. 21 days with a 9-day storm) skips it.
  it('puts the guest sky on a day every cycle of 21-60 days with a 2-8 day storm reaches', () => {
    const start = '2026-01-01';
    for (let cycleLength = 21; cycleLength <= 60; cycleLength++) {
      for (let periodLength = 2; periodLength <= 8; periodLength++) {
        const cycle = { periodStartDate: start, periodEndDate: addDays(start, periodLength - 1) };
        const averages = { cycleLength, periodLength, variationWindow: 0 };
        const days = Array.from({ length: cycleLength }, (_, i) => getStatusForCycleDay(averages, cycle, addDays(start, i)).referenceDay);
        expect({ cycleLength, periodLength, reached: days.includes(13) }).toEqual({ cycleLength, periodLength, reached: true });
      }
    }
  });

  // Some files are copies of another; what counts is the picture, read from the file itself.
  it('offers every picture once, under one painting', () => {
    const pictureOf = (p: PaintingId) =>
      createHash('md5').update(readFileSync(join(__dirname, `../../../assets/illustrations/${p}.webp`))).digest('hex');
    // The light rain painting sits on no day: it shows only on a day the person marks (E27).
    const used = [...new Set([...Object.values(SKY_DAYS).flat(), LIGHT_RAIN_PAINTING])];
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
  // What each reference day may show, along a storm's story: its peak (1-2), rain (3), easing (4),
  // its last day easing or clearing (5), clearing (6); dry days after; the sky gathers before the next one (26-28) and while it's late.
  const allowedOnDay = (day: number): SkyStage[] => {
    if (day <= 2) return ['peak'];
    if (day === 3) return ['rain'];
    if (day === 4) return ['easing'];
    if (day === 5) return ['easing', 'clearing'];
    if (day === 6) return ['clearing'];
    if (day <= 25) return ['dry'];
    if (day <= 27) return ['dry', 'gathering'];
    return ['gathering'];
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
    expect(misfits).toEqual([]);
  });

});

describe('getSkyCredit', () => {
  afterEach(() => setLanguage('en'));

  it('credits the artist under a guest sky, in the app’s language', () => {
    expect(getSkyCredit('guest-sea')).toBe('sky painted by La fée broc');
    setLanguage('fr');
    expect(getSkyCredit('guest-sea')).toBe('ciel peint par La fée broc');
  });

  it('credits no one under Orage’s own skies', () => {
    for (const painting of ALL_PAINTINGS.filter((p) => !isGuestPainting(p))) expect(getSkyCredit(painting)).toBeNull();
  });
});
