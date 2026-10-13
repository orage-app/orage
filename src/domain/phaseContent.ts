import { PHASE_CONTENT } from '../content/phaseContent.data';
import { CycleStatus, getStage, PhaseStage } from './cycleStatus';
import { Phase, PhaseContent, PhaseTip } from './types';

function getTipForDay(tips: PhaseTip[], dayWithinPhase: number): PhaseTip {
  const index = (Math.max(dayWithinPhase, 1) - 1) % tips.length; // dayWithinPhase is 1-indexed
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

// The line under the season's title on Home and Season: "Menstrual · Day 2 of 28".
export function formatSeasonSubtitle(phaseLabel: string, dayText: string): string {
  return `${phaseLabel} · ${dayText}`;
}

// The season a day belongs to, with the stage and day count the Season screen needs.
// A storm is Winter; an overdue storm stays at the end of Autumn ("Between seasons").
export interface SeasonDay {
  phase: Phase;
  dayWithinPhase: number;
  stage: PhaseStage;
  betweenSeasons: boolean;
}

export function getSeasonDay(status: CycleStatus, stormLength: number): SeasonDay {
  switch (status.kind) {
    case 'cycle':
      return { phase: status.phase, dayWithinPhase: status.dayWithinPhase, stage: status.stage, betweenSeasons: false };
    case 'period':
      return {
        phase: 'menstrual',
        dayWithinPhase: status.dayOfPeriod,
        stage: status.overdue ? 'late' : getStage(status.dayOfPeriod, stormLength),
        betweenSeasons: false,
      };
    case 'late':
      // daysLate keeps the tips rotating day to day while waiting.
      return { phase: 'luteal', dayWithinPhase: status.daysLate, stage: 'late', betweenSeasons: true };
  }
}

// "Early spring", "Mid autumn", …
export function getStageLabel(stage: PhaseStage, displayName: string): string {
  const prefix = stage === 'early' ? 'Early' : stage === 'mid' ? 'Mid' : 'Late';
  return `${prefix} ${displayName.toLowerCase()}`;
}
