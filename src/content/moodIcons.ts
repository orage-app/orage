// Mood icons offered on the journal page. Ids are what gets saved in DayLog.mood, so never
// rename one; add new moods at the end (the set is meant to grow past these 8).
//
// `placeholder` is a temporary glyph. When the final icon library lands, only
// src/components/MoodIcon.tsx needs to change: map each id to its real icon there.
export interface MoodIconDef {
  id: string;
  label: string; // accessibility label, never shown
  placeholder: string;
}

export const MOOD_ICONS: MoodIconDef[] = [
  { id: 'flame', label: 'Fiery', placeholder: '🔥' },
  { id: 'crown', label: 'Confident', placeholder: '👑' },
  { id: 'cake', label: 'Craving comfort', placeholder: '🍰' },
  { id: 'gem', label: 'Radiant', placeholder: '💎' },
  { id: 'brush', label: 'Creative', placeholder: '🖌️' },
  { id: 'snowflake', label: 'Withdrawn', placeholder: '❄️' },
  { id: 'tornado', label: 'Restless', placeholder: '🌪️' },
  { id: 'sun', label: 'Joyful', placeholder: '☀️' },
];

const BY_ID = new Map(MOOD_ICONS.map((icon) => [icon.id, icon]));

export function getMoodIcon(id: string): MoodIconDef | undefined {
  return BY_ID.get(id);
}
