import { Season } from '../domain/types';

// Mood icons offered on the journal page. Ids are what gets saved in DayLog.mood, so never
// rename one; add new moods at the end. Each id is drawn by the `mood-${id}` icon
// (src/components/icons/manifest.json).
export interface MoodIconDef {
  id: string;
  label: string; // accessibility label, never shown
}

export const MOOD_ICONS: MoodIconDef[] = [
  { id: 'flame', label: 'Fiery' },
  { id: 'crown', label: 'Confident' },
  { id: 'cake', label: 'Craving comfort' },
  { id: 'gem', label: 'Radiant' },
  { id: 'brush', label: 'Creative' },
  { id: 'snowflake', label: 'Withdrawn' },
  { id: 'tornado', label: 'Restless' },
  { id: 'sun', label: 'Joyful' },
  { id: 'cloud', label: 'Foggy' },
  { id: 'rain', label: 'Tender' },
  { id: 'wind', label: 'Scattered' },
  { id: 'thunder', label: 'Irritable' },
  { id: 'moon', label: 'Dreamy' },
  { id: 'anchor', label: 'Grounded' },
  { id: 'sofa', label: 'Cosy' },
  { id: 'coffee', label: 'Sleepy' },
  { id: 'balloon', label: 'Carefree' },
  { id: 'heart', label: 'Loving' },
  { id: 'zap', label: 'Energised' },
];

export const SEASON_MOOD_COUNT = 12;

// The moods offered first in each season, most fitting first. Each set mixes bright and low
// moods, so no feeling is pushed; the rest stay one "more moods" tap away.
export const SEASON_MOODS: Record<Season, string[]> = {
  winter: ['snowflake', 'sofa', 'coffee', 'rain', 'cloud', 'cake', 'moon', 'anchor', 'heart', 'tornado', 'thunder', 'sun'],
  spring: ['sun', 'zap', 'balloon', 'brush', 'gem', 'crown', 'heart', 'wind', 'anchor', 'flame', 'cloud', 'coffee'],
  summer: ['sun', 'crown', 'gem', 'flame', 'heart', 'zap', 'balloon', 'brush', 'wind', 'moon', 'sofa', 'cake'],
  autumn: ['tornado', 'thunder', 'cake', 'sofa', 'cloud', 'rain', 'wind', 'moon', 'anchor', 'coffee', 'snowflake', 'flame'],
};

const BY_ID = new Map(MOOD_ICONS.map((icon) => [icon.id, icon]));

export function getMoodIcon(id: string): MoodIconDef | undefined {
  return BY_ID.get(id);
}
