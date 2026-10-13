// Words Orage never shows: its copy speaks in weather and seasons only. Checked over every visible
// string (content/__tests__/copy.test.ts); the clinical season names ("Menstrual", …) are the one
// exception, kept as the small label next to the season (user, 2026-10-12).
export const CLINICAL_WORDS =
  /\b(period|flow|blood|bleed\w*|menstru\w*|menses|uter\w*|cramp\w*|pms|estrogen|progesterone|hormon\w*|ovar\w*|ovulat\w*|luteal|follicul\w*|egg|pregnan\w*|fertil\w*|contracept\w*|tampon\w*|sanitary|gyn\w*|spotting)\b/i;
