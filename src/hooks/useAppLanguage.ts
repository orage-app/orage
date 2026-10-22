import { useLocales } from 'expo-localization';
import { Language, resolveLanguage, setLanguage } from '../i18n';
import { usePrefsStore } from '../store/prefsStore';

// The language the app speaks: the one picked in Settings, or the phone's (« Automatic »), which
// Android can change while the app runs (useLocales follows it). Set before the screens under it
// render, so every t() call in this render already reads it.
export function useAppLanguage(): Language {
  const pref = usePrefsStore((s) => s.language);
  const locales = useLocales();
  const language = resolveLanguage(
    pref,
    locales.map((locale) => locale.languageTag)
  );
  setLanguage(language);
  return language;
}
