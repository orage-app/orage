import { Phase, PhaseContent } from '../domain/types';
import source from './phaseContent.source.json';

// The source JSON uses "ovulatory" as the phase id; our domain type uses "ovulation".
const PHASE_ID_MAP: Record<string, Phase> = {
  menstrual: 'menstrual',
  follicular: 'follicular',
  ovulatory: 'ovulation',
  luteal: 'luteal',
};

export const PHASE_CONTENT: Record<Phase, PhaseContent> = Object.fromEntries(
  source.phases.map((entry) => {
    const phase = PHASE_ID_MAP[entry.id];
    const content: PhaseContent = {
      phase,
      season: entry.season as PhaseContent['season'],
      displayName: entry.displayName,
      clinicalName: entry.clinicalName,
      skyMood: entry.skyMood,
      overview: entry.overview,
      intro: entry.intro,
      traits: entry.traits as PhaseContent['traits'],
      eat: entry.eat,
      move: entry.move,
      plan: entry.plan,
    };
    return [phase, content];
  })
) as Record<Phase, PhaseContent>;
