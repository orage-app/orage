import type { WeatherKey } from '../domain/weather';

// Home's three chips for a day: energy · focus · mood, one word each, in weather/season wording.
// Placeholder wording until confirmed; follicular (bright) follows the mockup.
export const DAY_CHIP_WORDS: Record<WeatherKey, [energy: string, focus: string, mood: string]> = {
  storm: ['Low', 'Inward', 'Tender'],
  clearing: ['Returning', 'Clearer', 'Softer'],
  rising: ['Rising', 'Curious', 'Hopeful'],
  bright: ['High', 'Sharp', 'Lifted'],
  fullSun: ['Peak', 'Bold', 'Radiant'],
  steady: ['Steady', 'Focused', 'Calm'],
  stormIncoming: ['Dipping', 'Scattered', 'Sensitive'],
  overcast: ['Waiting', 'Hazy', 'Patient'],
};
