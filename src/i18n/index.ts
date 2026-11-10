import { en } from './en';
import { fr } from './fr';
import { Catalog, Message, MessageKey, Values } from './catalog';

export type { MessageKey } from './catalog';

// The languages Orage speaks (docs/features/french.md). English is the fallback.
export type Language = 'en' | 'fr';
export const LANGUAGES: readonly Language[] = ['en', 'fr'];

// What Settings saves: a language, or "Automatic" (the phone's own).
export type LanguagePref = 'auto' | Language;
export const LANGUAGE_PREFS: readonly LanguagePref[] = ['auto', 'en', 'fr'];

const CATALOGS: Record<Language, Catalog> = { en, fr };

// The language every t() call reads. Set once at launch and on each change, before the screens
// render again (useAppLanguage); domain code that words things (reminders, dates) reads it too.
let current: Language = 'en';

export function getLanguage(): Language {
  return current;
}

export function setLanguage(language: Language): void {
  current = language;
}

// "Automatic" takes the first of the phone's languages Orage speaks (a phone set to German, then
// French, gets French); none of them: English. Phone languages are BCP 47 tags ("fr-CA", "en").
export function resolveLanguage(pref: LanguagePref, phoneLanguages: readonly string[]): Language {
  if (pref !== 'auto') return pref;
  for (const tag of phoneLanguages) {
    const code = tag.toLowerCase().split(/[-_]/)[0] as Language;
    if (LANGUAGES.includes(code)) return code;
  }
  return 'en';
}

// The plural form a count takes: French counts 0 and 1 as one, English only 1.
export function pluralForm(count: number, language: Language = current): 'one' | 'other' {
  if (language === 'fr') return Math.abs(count) < 2 ? 'one' : 'other';
  return Math.abs(count) === 1 ? 'one' : 'other';
}

function fill(text: string, values: Values | undefined): string {
  if (!values) return text;
  return text.replace(/\{(\w+)\}/g, (whole, name: string) => (Object.hasOwn(values, name) ? String(values[name]) : whole));
}

function pick(message: Message, values: Values | undefined, language: Language): string {
  if (typeof message === 'string') return message;
  const count = values?.count;
  if (typeof count !== 'number') throw new Error('A plural message needs a number `count`');
  return message[pluralForm(count, language)];
}

// A message in the current language, its {blanks} filled: t('home.update'), t('cycles.days', { count: 5 }).
export function t(key: MessageKey, values?: Values): string {
  return translate(current, key, values);
}

// The same in a given language (tests, and the language picker naming each language in its own).
export function translate(language: Language, key: MessageKey, values?: Values): string {
  return fill(pick(CATALOGS[language][key], values, language), values);
}

// The first letter as a capital: a French weekday starting a label ("Jeudi 22 octobre").
export function capitalize(text: string): string {
  return text.charAt(0).toLocaleUpperCase() + text.slice(1);
}
