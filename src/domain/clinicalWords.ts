// Words Orage never shows: its copy speaks in weather and seasons only. Checked over every visible
// string (content/__tests__/copy.test.ts); the clinical season names ("Menstrual", …) are the one
// exception, kept as the small label next to the season (user, 2026-10-12). One line may use "period"
// / « règles »: onboarding's `onboarding.start.storm`, the one place the storm is said plainly (testers
// T11, T12; user, 2026-12-07).
export const CLINICAL_WORDS =
  /\b(period|flow|blood|bleed\w*|menstru\w*|menses|uter\w*|cramp\w*|pms|estrogen|progesterone|hormon\w*|ovar\w*|ovulat\w*|luteal|follicul\w*|egg|pregnan\w*|fertil\w*|contracept\w*|tampon\w*|sanitary|gyn\w*|spotting)\b/i;

// The same in French. Word edges are letters in any alphabet (\b stops at é), and "règles" stays
// out of the copy even as "rules".
export const CLINICAL_WORDS_FR =
  /(?<!\p{L})(règles?|flux|sang\p{L}*|saign\p{L}*|menstru\p{L}*|utér\p{L}*|crampe\p{L}*|spm|œstrog\p{L}*|oestrog\p{L}*|progestérone|hormon\p{L}*|ovair\p{L}*|ovul\p{L}*|lutéal\p{L}*|follicul\p{L}*|ovocyte\p{L}*|enceinte|grossesse\p{L}*|fertil\p{L}*|contracept\p{L}*|tampon\p{L}*|hygiénique\p{L}*|gynéco\p{L}*|spotting)(?!\p{L})/iu;

// The list for a language.
export function clinicalWordsFor(language: 'en' | 'fr'): RegExp {
  return language === 'fr' ? CLINICAL_WORDS_FR : CLINICAL_WORDS;
}
