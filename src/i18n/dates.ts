import { getLanguage, Language } from './index';

// Day and month names for each language, kept here rather than taken from Intl: Hermes's Intl is
// partial on Android and Jest's differs from the phone's, so dates read the same everywhere.
// French names are lowercase (they take a capital only starting a label: capitalize()).
interface DateNames {
  months: readonly string[];
  monthsShort: readonly string[];
  weekdays: readonly string[]; // Sunday first, as Date.getUTCDay()
  weekdaysShort: readonly string[];
  weekdayInitials: readonly string[]; // Monday first, as the calendars
}

export const DATE_NAMES: Record<Language, DateNames> = {
  en: {
    months: ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'],
    monthsShort: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
    weekdays: ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'],
    weekdaysShort: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
    weekdayInitials: ['M', 'T', 'W', 'T', 'F', 'S', 'S'],
  },
  fr: {
    months: ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'],
    monthsShort: ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'],
    weekdays: ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'],
    weekdaysShort: ['dim', 'lun', 'mar', 'mer', 'jeu', 'ven', 'sam'], // as on the landing page: « Jeu 22 »
    weekdayInitials: ['L', 'M', 'M', 'J', 'V', 'S', 'D'],
  },
};

export function dateNames(language: Language = getLanguage()): DateNames {
  return DATE_NAMES[language];
}

// French writes the first of the month "1er".
export function dayOfMonth(day: number, language: Language = getLanguage()): string {
  return language === 'fr' && day === 1 ? '1er' : String(day);
}

// French: "21 h" or "21 h 30" (the space never breaks). English: as the phone shows times,
// "9:00 PM" or "21:00", so a French sentence never carries an English time.
export function formatTime(hour: number, minute: number, language: Language = getLanguage()): string {
  if (language === 'fr') return minute === 0 ? `${hour}\u00a0h` : `${hour}\u00a0h\u00a0${String(minute).padStart(2, '0')}`;
  return new Date(2000, 0, 1, hour, minute).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
}
