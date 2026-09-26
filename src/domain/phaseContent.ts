import { PHASE_CONTENT } from '../content/phaseContent.data';
import { PhaseStage } from './cycleStatus';
import { Phase, PhaseContent, PhaseTip } from './types';

function getTipForDay(tips: PhaseTip[], dayWithinPhase: number): PhaseTip {
  const index = (dayWithinPhase - 1) % tips.length; // dayWithinPhase is 1-indexed
  return tips[index];
}

export interface DailyPhaseContent {
  content: PhaseContent;
  overviewText: string;
  eatTip: PhaseTip;
  moveTip: PhaseTip;
  planTip: PhaseTip;
}

export function getPhaseContent(phase: Phase): PhaseContent {
  return PHASE_CONTENT[phase];
}

export function getDailyPhaseContent(phase: Phase, dayWithinPhase: number, stage: PhaseStage): DailyPhaseContent {
  const content = getPhaseContent(phase);
  return {
    content,
    overviewText: content.overview[stage],
    eatTip: getTipForDay(content.eat, dayWithinPhase),
    moveTip: getTipForDay(content.move, dayWithinPhase),
    planTip: getTipForDay(content.plan, dayWithinPhase),
  };
}

// "Menstrual", "Follicular", … or "Between seasons" once the storm is overdue.
export function getPhaseLabel(phase: Phase | 'late'): string {
  return phase === 'late' ? 'Between seasons' : getPhaseContent(phase).clinicalName.replace(/ Phase$/, '');
}
