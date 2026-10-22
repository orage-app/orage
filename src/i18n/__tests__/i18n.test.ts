import { PAINTING_WEATHER, PaintingId } from '../../content/skies';
import { MOOD_ICONS } from '../../content/moodIcons';
import { PHASE_CONTENT } from '../../content/phaseContent.data';
import { skyCaption } from '../../components/journal/SkyPolaroid';
import {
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
    expect(PAINTING_WEATHER['day-07-a'].label).toBe(fr['sky.day-07-a']);
  });

  it('a saved journal page shows its sky’s word in today’s language, not the one saved with it', () => {
    const saved = { painting: 'day-17-b', phase: 'late', weather: 'Storm incoming' } as const;
    setLanguage('fr');
    expect(skyCaption(saved)).toBe(fr['sky.day-17-b']);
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
    expect(formatWeekdayDay('2026-10-22')).toBe('Thu 22');
    expect(formatLongDate('2026-10-22')).toBe('Thursday, October 22');
    expect(formatMonthYear(10, 2026)).toBe('October 2026');
    expect(formatWeekday('2026-10-24')).toBe('Saturday');
    expect(formatRelativeDay('2026-10-24', '2026-10-22')).toBe('Saturday');
    expect(getWeekdayInitials()).toEqual(['M', 'T', 'W', 'T', 'F', 'S', 'S']);
  });

  it('in French: day first, lowercase names in a sentence, a capital starting a label, the 1st as « 1er »', () => {
    setLanguage('fr');
    expect(formatMonthDay('2026-10-22')).toBe('22 oct.');
    expect(formatMonthDay('2026-10-01')).toBe('1er oct.');
    expect(formatMonthDay('2026-05-03')).toBe('3 mai');
    expect(formatMonthDayYear('2025-06-10')).toBe('10 juin 2025');
    expect(formatWeekdayDay('2026-10-22')).toBe('Jeu. 22');
    expect(formatLongDate('2026-10-22')).toBe('Jeudi 22 octobre');
    expect(formatLongDate('2026-10-01')).toBe('Jeudi 1er octobre');
    expect(formatMonthYear(8, 2026)).toBe('Août 2026');
    expect(formatWeekday('2026-10-24')).toBe('samedi');
    expect(formatRelativeDay('2026-10-24', '2026-10-22')).toBe('Samedi');
    expect(getWeekdayInitials()).toEqual(['L', 'M', 'M', 'J', 'V', 'S', 'D']);
  });

  it('times in French, never split across lines', () => {
    expect(formatTime(21, 0, 'fr')).toBe('21 h');
    expect(formatTime(6, 30, 'fr')).toBe('6 h 30');
    setLanguage('fr');
    expect(formatJournalTimeRow({ hour: 21, minute: 0 })).toBe(translate('fr', 'reminders.around', { time: '21 h' }));
  });
});
