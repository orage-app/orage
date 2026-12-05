import { PAINTING_WEATHER, PaintingId } from '../../content/skies';
import { MOOD_ICONS } from '../../content/moodIcons';
import { PHASE_CONTENT } from '../../content/phaseContent.data';
import { skyCaption } from '../../components/journal/SkyPolaroid';
import {
  formatDateRange,
  formatLongDate,
  formatMonthDay,
  formatMonthDayYear,
  formatMonthYear,
  formatRelativeDay,
  formatWeekday,
  formatWeekdayDay,
  getWeekdayInitials,
} from '../../domain/dateMath';
import { formatJournalTimeRow } from '../../domain/reminders';
import { en } from '../en';
import { fr } from '../fr';
import { capitalize, getLanguage, LANGUAGES, pluralForm, resolveLanguage, setLanguage, t, translate } from '..';
import { formatTime } from '../dates';
import type { Message } from '../catalog';
import app from '../../../app.json';

afterEach(() => setLanguage('en'));

describe('resolveLanguage', () => {
  it('takes the language picked in Settings', () => {
    expect(resolveLanguage('fr', ['en-US'])).toBe('fr');
    expect(resolveLanguage('en', ['fr-FR'])).toBe('en');
  });

  it('« Automatic » takes the first phone language Orage speaks, whatever the region', () => {
    expect(resolveLanguage('auto', ['fr-CA'])).toBe('fr');
    expect(resolveLanguage('auto', ['de-DE', 'fr-FR', 'en-GB'])).toBe('fr');
    expect(resolveLanguage('auto', ['en-GB', 'fr-FR'])).toBe('en');
    expect(resolveLanguage('auto', ['FR_be'])).toBe('fr');
  });

  it('falls back to English when the phone speaks none of them', () => {
    expect(resolveLanguage('auto', ['de-DE', 'es-ES'])).toBe('en');
    expect(resolveLanguage('auto', [])).toBe('en');
  });
});

describe('the phone', () => {
  it('lists every language Orage speaks, so its per-app language setting offers them (expo-localization)', () => {
    const plugin = app.expo.plugins.find((p) => Array.isArray(p) && p[0] === 'expo-localization') as [string, { supportedLocales: string[]; allowDynamicLocaleChangesAndroid: boolean }];
    expect(plugin[1].supportedLocales).toEqual([...LANGUAGES]);
    // A change there reaches the app in place (useLocales), without restarting the screen.
    expect(plugin[1].allowDynamicLocaleChangesAndroid).toBe(true);
  });
});

describe('t', () => {
  it('reads the current language', () => {
    setLanguage('fr');
    expect(getLanguage()).toBe('fr');
    expect(t('date.today')).toBe(fr['date.today']);
    setLanguage('en');
    expect(t('date.today')).toBe('Today');
  });

  it('fills the blanks', () => {
    expect(t('cycle.dayNofM', { day: 3, length: 28 })).toBe('Day 3 of 28');
  });

  it('picks the plural form by count, in each language’s rule', () => {
    expect(pluralForm(1, 'en')).toBe('one');
    expect(pluralForm(0, 'en')).toBe('other');
    expect(pluralForm(2, 'en')).toBe('other');
    expect(pluralForm(0, 'fr')).toBe('one');
    expect(pluralForm(1, 'fr')).toBe('one');
    expect(pluralForm(2, 'fr')).toBe('other');
    expect(t('cycles.days', { count: 1 })).toBe('1 day');
    expect(t('cycles.days', { count: 5 })).toBe('5 days');
  });

  it('asks a plural message for its count', () => {
    expect(() => t('cycles.days')).toThrow();
  });

  it('capitalizes a label’s first letter', () => {
    expect(capitalize('jeudi 22 octobre')).toBe('Jeudi 22 octobre');
    expect(capitalize('été')).toBe('Été');
  });
});

describe('the catalogs', () => {
  const blanks = (message: Message) =>
    (typeof message === 'string' ? [message] : [message.one, message.other])
      .flatMap((text) => text.match(/\{\w+\}/g) ?? [])
      .filter((blank, i, all) => all.indexOf(blank) === i)
      .sort();

  it('have the same keys, plural where English is plural', () => {
    expect(Object.keys(fr).sort()).toEqual(Object.keys(en).sort());
    for (const key of Object.keys(en) as (keyof typeof en)[]) {
      expect([key, typeof fr[key]]).toEqual([key, typeof en[key]]);
    }
  });

  it('use the same blanks for each message', () => {
    for (const key of Object.keys(en) as (keyof typeof en)[]) {
      // A singular French form may leave out a {count} of 1 ("Learned from your last storm").
      expect([key, blanks(fr[key]).filter((b) => b !== '{count}')]).toEqual([key, blanks(en[key]).filter((b) => b !== '{count}')]);
    }
  });

  it('never leave a message empty', () => {
    for (const language of LANGUAGES) {
      for (const key of Object.keys(en) as (keyof typeof en)[]) expect([key, translate(language, key, { count: 2 }).trim()]).not.toEqual([key, '']);
    }
  });

  it('give each painting its own word and each mood its own name, in every language', () => {
    for (const language of LANGUAGES) {
      setLanguage(language);
      const words = (Object.keys(PAINTING_WEATHER) as PaintingId[]).map((painting) => PAINTING_WEATHER[painting].label);
      expect(new Set(words).size).toBe(words.length);
      const moods = MOOD_ICONS.map((mood) => mood.label);
      expect(new Set(moods).size).toBe(moods.length);
    }
  });

  it('name every mood and every painting', () => {
    for (const language of LANGUAGES) {
      setLanguage(language);
      for (const mood of MOOD_ICONS) expect(mood.label).not.toMatch(/^mood\./);
      for (const painting of Object.keys(PAINTING_WEATHER) as PaintingId[]) expect(PAINTING_WEATHER[painting].label).not.toMatch(/^sky\./);
    }
  });
});

describe('words read when shown', () => {
  it('a painting’s word follows the language', () => {
    expect(PAINTING_WEATHER['day-07-a'].label).toBe('Light rain');
    setLanguage('fr');
    expect(PAINTING_WEATHER['day-07-a'].label).toBe('Petite pluie');
  });

  it('a saved journal page shows its sky’s word in today’s language, not the one saved with it', () => {
    const saved = { painting: 'day-17-b', phase: 'late', weather: 'Storm incoming' } as const;
    setLanguage('fr');
    expect(skyCaption(saved)).toBe('Tempête en approche');
  });

  it('keeps the saved word only for a painting Orage no longer knows', () => {
    const saved = { painting: 'day-99' as PaintingId, phase: 'late', weather: 'Old word' } as const;
    expect(skyCaption(saved)).toBe('Old word');
  });

  it('the season copy follows the language, the same shape in both', () => {
    for (const phase of ['menstrual', 'follicular', 'ovulation', 'luteal'] as const) {
      const [a, b] = [PHASE_CONTENT.en[phase], PHASE_CONTENT.fr[phase]];
      expect(b.traits.map((x) => [x.id, x.kind])).toEqual(a.traits.map((x) => [x.id, x.kind]));
      for (const section of ['eat', 'move', 'plan'] as const) {
        expect(b[section].map((tip) => tip.id)).toEqual(a[section].map((tip) => tip.id));
        expect(Object.keys(b.intro)).toEqual(Object.keys(a.intro));
      }
      expect(Object.keys(b.overview)).toEqual(Object.keys(a.overview));
    }
  });
});

describe('dates', () => {
  it('in English', () => {
    expect(formatMonthDay('2026-10-01')).toBe('Oct 1');
    expect(formatMonthDayYear('2025-06-10')).toBe('Jun 10, 2025');
    expect(formatDateRange('2026-09-12', '2026-09-16')).toBe('Sep 12 – Sep 16');
    expect(formatDateRange('2026-09-12', '2026-09-16', true)).toBe('Sep 12 – ~Sep 16');
    expect(formatWeekdayDay('2026-10-22')).toBe('Thu 22');
    expect(formatLongDate('2026-10-22')).toBe('Thursday, October 22');
    expect(formatMonthYear(10, 2026)).toBe('October 2026');
    expect(formatWeekday('2026-10-24')).toBe('Saturday');
    expect(formatRelativeDay('2026-10-24', '2026-10-22')).toBe('Saturday');
    expect(getWeekdayInitials()).toEqual(['M', 'T', 'W', 'T', 'F', 'S', 'S']);
  });

  it('in French: day first, lowercase names in a sentence, a capital starting a label, the 1st as « 1er »', () => {
    setLanguage('fr');
    expect(formatMonthDay('2026-10-22')).toBe('22\u00a0oct.');
    expect(formatMonthDay('2026-10-01')).toBe('1er\u00a0oct.');
    expect(formatMonthDay('2026-05-03')).toBe('3\u00a0mai');
    expect(formatMonthDayYear('2025-06-10')).toBe('10\u00a0juin 2025');
    expect(formatDateRange('2026-09-12', '2026-09-16')).toBe('12 – 16\u00a0sept.');
    expect(formatDateRange('2026-09-12', '2026-09-16', true)).toBe('12 – ~16\u00a0sept.');
    expect(formatDateRange('2026-09-28', '2026-10-02')).toBe('28\u00a0sept. – 2\u00a0oct.');
    expect(formatDateRange('2025-12-28', '2026-01-02')).toBe('28\u00a0déc. – 2\u00a0janv.');
    expect(formatWeekdayDay('2026-10-22')).toBe('Jeu 22');
    expect(formatLongDate('2026-10-22')).toBe('Jeudi 22\u00a0octobre');
    expect(formatLongDate('2026-10-01')).toBe('Jeudi 1er\u00a0octobre');
    expect(formatMonthYear(8, 2026)).toBe('Août 2026');
    expect(formatWeekday('2026-10-24')).toBe('samedi');
    expect(formatRelativeDay('2026-10-24', '2026-10-22')).toBe('Samedi');
    expect(getWeekdayInitials()).toEqual(['L', 'M', 'M', 'J', 'V', 'S', 'D']);
  });

  it('times in French, never split across lines', () => {
    expect(formatTime(21, 0, 'fr')).toBe('21\u00a0h');
    expect(formatTime(6, 30, 'fr')).toBe('6\u00a0h\u00a030');
    setLanguage('fr');
    expect(formatJournalTimeRow({ hour: 21, minute: 0 })).toBe(translate('fr', 'reminders.around', { time: '21\u00a0h' }));
  });
});

// The user's rewordings from the phone round (TEST_FINDINGS, 2026-11-02 / 04).
describe('French settled on the phone', () => {
  it('the storm reminder offer asks for a reminder, in plain words (P14)', () => {
    expect(fr['reminders.offer.storm.title']).toBe('Un rappel avant ta tempête ?');
    expect(fr['reminders.offer.storm.body']).toBe(
      'Un message quand ta tempête approche, et un autre si elle se fait attendre ou dure plus que d’habitude.'
    );
    expect(fr['reminders.row.stormStillLogged.note']).toBe('Un message le matin tous les 3 jours si elle dure plus que d’habitude');
    for (const message of Object.values(fr).flatMap((m) => (typeof m === 'string' ? [m] : Object.values(m)))) {
      expect(message).not.toMatch(/petit point|une alerte/i);
    }
  });

  it('the spring journal nudge opens on a clearing sky (P15)', () => {
    expect(fr['reminders.journal.follicular.0.title']).toBe('Le ciel se dégage\u00a0?');
  });
});
