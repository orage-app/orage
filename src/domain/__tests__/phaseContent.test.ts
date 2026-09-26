import { getDailyPhaseContent, getPhaseContent, getPhaseLabel } from '../phaseContent';
import { Phase } from '../types';

describe('getPhaseContent', () => {
  it('returns content keyed by the domain phase id for all four phases', () => {
    const phases: Phase[] = ['menstrual', 'follicular', 'ovulation', 'luteal'];
    for (const phase of phases) {
      expect(getPhaseContent(phase).phase).toBe(phase);
    }
  });

  it('remaps the source JSON\'s "ovulatory" id to the domain\'s "ovulation"', () => {
    // If the id map in phaseContent.data.ts ever regresses, this throws instead of silently
    // returning undefined content for the ovulation phase.
    expect(getPhaseContent('ovulation')).toBeDefined();
    expect(getPhaseContent('ovulation').displayName).toBeTruthy();
  });
});

describe('getDailyPhaseContent', () => {
  const content = getPhaseContent('luteal');

  it('picks the overview text for the given stage', () => {
    expect(getDailyPhaseContent('luteal', 1, 'early').overviewText).toBe(content.overview.early);
    expect(getDailyPhaseContent('luteal', 6, 'mid').overviewText).toBe(content.overview.mid);
    expect(getDailyPhaseContent('luteal', 12, 'late').overviewText).toBe(content.overview.late);
  });

  it('rotates tips independently across eat/move/plan by day-within-phase', () => {
    const day1 = getDailyPhaseContent('luteal', 1, 'early');
    expect(day1.eatTip).toEqual(content.eat[0]);
    expect(day1.moveTip).toEqual(content.move[0]);
    expect(day1.planTip).toEqual(content.plan[0]);
  });

  it('wraps back to the first tip once day-within-phase exceeds the tip count (luteal is 12 days, 5 tips)', () => {
    const day1 = getDailyPhaseContent('luteal', 1, 'early');
    const day6 = getDailyPhaseContent('luteal', 6, 'mid');
    expect(day6.eatTip).toEqual(day1.eatTip);
  });
});

describe('getPhaseLabel', () => {
  it('drops the word "Phase" from the clinical name', () => {
    expect(getPhaseLabel('follicular')).toBe('Follicular');
  });

  it('names the overdue state without a phase', () => {
    expect(getPhaseLabel('late')).toBe('Between seasons');
  });
});
