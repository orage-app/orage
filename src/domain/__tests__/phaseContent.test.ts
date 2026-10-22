import source from '../../content/phaseContent.source.json';
import { CLINICAL_WORDS } from '../clinicalWords';
import { CycleStatus } from '../cycleStatus';
import { formatSeasonSubtitle, getDailyPhaseContent, getPhaseContent, getPhaseLabel, getSeasonDay, getStageLabel } from '../phaseContent';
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

  it('still gives real tips for a day 0 or below (never tips[-1])', () => {
    const daily = getDailyPhaseContent('luteal', 0, 'early');
    expect(daily.eatTip).toBe(content.eat[0]);
    expect(daily.moveTip).toBe(content.move[0]);
    expect(daily.planTip).toBe(content.plan[0]);
  });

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

describe('getSeasonDay', () => {
  it('passes a cycle day through unchanged', () => {
    const status: CycleStatus = {
      kind: 'cycle',
      phase: 'follicular',
      dayWithinPhase: 3,
      phaseLengthInDays: 8,
      stage: 'early',
      daysUntilExpectedPeriod: 18,
      referenceDay: 8,
    };
    expect(getSeasonDay(status, 5)).toEqual({ phase: 'follicular', dayWithinPhase: 3, stage: 'early', betweenSeasons: false });
  });

  it('makes a storm day Winter, staged across the usual storm length', () => {
    const storm = (dayOfPeriod: number, overdue = false): CycleStatus => ({
      kind: 'period',
      dayOfPeriod,
      overdue,
      referenceDay: Math.min(dayOfPeriod, 5),
    });
    expect(getSeasonDay(storm(1), 5)).toMatchObject({ phase: 'menstrual', dayWithinPhase: 1, stage: 'early' });
    expect(getSeasonDay(storm(3), 5).stage).toBe('mid');
    expect(getSeasonDay(storm(5), 5).stage).toBe('late');
    expect(getSeasonDay(storm(7, true), 5)).toMatchObject({ stage: 'late', betweenSeasons: false });
  });

  it('keeps an overdue storm at the end of Autumn, rotating tips daily', () => {
    const day1 = getSeasonDay({ kind: 'late', daysLate: 1, referenceDay: 29 }, 5);
    const day2 = getSeasonDay({ kind: 'late', daysLate: 2, referenceDay: 30 }, 5);
    expect(day1).toEqual({ phase: 'luteal', dayWithinPhase: 1, stage: 'late', betweenSeasons: true });
    expect(getDailyPhaseContent(day2.phase, day2.dayWithinPhase, day2.stage).eatTip).not.toEqual(
      getDailyPhaseContent(day1.phase, day1.dayWithinPhase, day1.stage).eatTip
    );
  });
});

describe('getStageLabel', () => {
  it('reads as a point in the season', () => {
    expect(getStageLabel('early', 'follicular')).toBe('Early spring');
    expect(getStageLabel('mid', 'luteal')).toBe('Mid autumn');
    expect(getStageLabel('late', 'menstrual')).toBe('Late winter');
  });
});

describe('phase content copy', () => {
  it('has one energy, focus and mood trait per season', () => {
    for (const phase of ['menstrual', 'follicular', 'ovulation', 'luteal'] as const) {
      expect(getPhaseContent(phase).traits.map((t) => t.kind)).toEqual(['energy', 'focus', 'mood']);
    }
  });

  it('has an intro line for each tip tab', () => {
    for (const phase of ['menstrual', 'follicular', 'ovulation', 'luteal'] as const) {
      const { intro } = getPhaseContent(phase);
      for (const tab of ['eat', 'move', 'plan'] as const) expect(intro[tab].length).toBeGreaterThan(0);
    }
  });

  it('keeps to weather and season words (clinical names and ids aside)', () => {
    const { phases } = source as { phases: { clinicalName: string }[] };
    const copy = JSON.stringify(phases.map(({ clinicalName, ...rest }) => rest), (key, value) =>
      key === 'id' ? undefined : value
    );
    expect(copy).not.toMatch(CLINICAL_WORDS);
  });

  it('never counts a cycle in months, and summer (a few days) never in weeks', () => {
    const { phases } = source as { phases: { id: string; clinicalName: string }[] };
    const copyOf = (phase: object) => JSON.stringify(phase);
    for (const phase of phases) expect(copyOf(phase)).not.toMatch(/\bmonth/i);
    const summer = phases.find((p) => p.id === 'ovulatory')!;
    expect(copyOf(summer)).not.toMatch(/\bweek/i);
  });

  // TEST_FINDINGS E24: late autumn read the same list of heavy days twice, in the summary and just below.
  it('names the heavy days of late autumn once, in the late paragraph', () => {
    const { summary, late } = getPhaseContent('luteal').overview;
    for (const word of ['irritability', 'low mood', 'puffiness', 'tiredness']) {
      expect(late).toContain(word);
      expect(summary).not.toContain(word);
    }
    expect(summary).toMatch(/the light slowly dims\.$/);
  });
});

describe('formatSeasonSubtitle', () => {
  it('joins the label and the day with a middle dot, like the rest of the app', () => {
    expect(formatSeasonSubtitle('Menstrual', 'Day 2 of 28')).toBe('Menstrual · Day 2 of 28');
    expect(formatSeasonSubtitle('Between seasons', 'Day 34')).toBe('Between seasons · Day 34');
  });
});
