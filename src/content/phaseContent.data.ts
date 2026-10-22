import { Phase, PhaseContent } from '../domain/types';
import type { Language } from '../i18n';
import en from './phaseContent.source.json';
import fr from './phaseContent.fr.json';

// The source JSON uses "ovulatory" as the phase id; our domain type uses "ovulation".
const PHASE_ID_MAP: Record<string, Phase> = {
  menstrual: 'menstrual',
  follicular: 'follicular',
  ovulatory: 'ovulation',
  luteal: 'luteal',
};

type Source = typeof en;

function build(source: Source): Record<Phase, PhaseContent> {
  return Object.fromEntries(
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
}

// Each season's copy in each language: the French file is the English one's twin, same ids, same
// sections, same number of tips (tested), written in French rather than translated.
export const PHASE_CONTENT: Record<Language, Record<Phase, PhaseContent>> = { en: build(en), fr: build(fr satisfies Source) };
