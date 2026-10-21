import { CycleStatus } from '../cycleStatus';
import { freshApp, Onboarded } from '../storyWalk/app';
import { KNOWN_CAUSES, knownFinding } from '../storyWalk/known';
import { Failure, Morning } from '../storyWalk/promises';

// Each open finding excuses only its exact cause (docs/features/story-tests.md §6): here, a failure
// it must take and a near miss it must leave as new.

const storm = (day: number, overdue = false): CycleStatus => ({ kind: 'period', dayOfPeriod: day, overdue, referenceDay: Math.min(day, 5) });
const late: CycleStatus = { kind: 'late', daysLate: 1, referenceDay: 29 };
const spring: CycleStatus = {
  kind: 'cycle',
  phase: 'follicular',
  dayWithinPhase: 1,
  phaseLengthInDays: 8,
  stage: 'early',
  daysUntilExpectedPeriod: 20,
  referenceDay: 6,
};

const app: Onboarded = {
  ...freshApp('2026-05-10'),
  settings: { averageCycleLength: 28, averagePeriodLength: 5 },
  log: { currentCycle: { periodStartDate: '2026-05-01', periodEndDate: '2026-05-05' }, history: [] },
  logsByDate: { '2026-05-08': { date: '2026-05-08', skipped: true }, '2026-05-09': { date: '2026-05-09', notes: 'x' } },
};
const back: Onboarded = { ...app, todayISO: '2026-04-20' }; // the phone's date went back before the storm
const seen: { state: Onboarded; prev: Morning | null } = { state: app, prev: null };
const f = (failure: Partial<Failure>): Failure => ({ promise: 'D3', date: '2026-05-10', detail: '', ...failure });
const lastOnTime = { screens: { next: { expected: '2026-05-10', latest: '2026-05-10' } } } as unknown as Morning;

const CASES: Record<string, { takes: [Failure, typeof seen]; leaves: [Failure, typeof seen] }> = {
  E21: {
    takes: [f({ part: 'goes back', status: storm(7), painting: 'day-02-b', before: 'day-05-a' }), seen],
    leaves: [f({ part: 'goes back', status: storm(4), painting: 'day-02-b', before: 'day-05-a' }), seen],
  },
  E22: {
    takes: [f({ promise: 'D8', status: late, painting: 'shared-backup-storm-rain' }), seen],
    leaves: [f({ promise: 'D4', status: spring, painting: 'shared-backup-storm-rain' }), seen],
  },
  E27: {
    takes: [f({ promise: 'D5', status: storm(5), painting: 'day-07-a' }), seen],
    leaves: [f({ promise: 'D5', status: storm(3), painting: 'day-07-a' }), seen],
  },
  E28: {
    takes: [f({ promise: 'D7', status: storm(3), painting: 'day-05-b' }), seen],
    leaves: [f({ promise: 'D7', status: spring, painting: 'day-05-b' }), seen],
  },
  E29: {
    takes: [f({ part: 'last day', status: storm(3), painting: 'day-03-a' }), seen],
    leaves: [f({ part: 'last day', status: storm(5), painting: 'shared-backup-soft-rain' }), seen],
  },
  E30: {
    takes: [f({ promise: 'F1', detail: 'banner "Storm around Tuesday.", expected "Storm expected in ~3 days."' }), seen],
    // Planted bug #20 (storm news from 4 days): "Storm around …" where no news is due.
    leaves: [f({ promise: 'F1', detail: 'banner "Storm around Friday.", expected "How is the weather today?"' }), seen],
  },
  E31: {
    takes: [f({ promise: 'J5', date: '2026-05-08' }), seen],
    leaves: [f({ promise: 'J5', date: '2026-05-09' }), seen],
  },
  E32: {
    takes: [f({ promise: 'A2' }), { state: back, prev: null }],
    leaves: [f({ promise: 'A2' }), seen],
  },
  E33: {
    takes: [f({ promise: 'B5' }), { state: back, prev: null }],
    leaves: [f({ promise: 'B5' }), seen],
  },
  E34: {
    takes: [f({ promise: 'B8' }), { state: app, prev: lastOnTime }],
    leaves: [f({ promise: 'B8' }), seen],
  },
  E35: {
    takes: [f({ promise: 'D7', status: storm(5), painting: 'day-05-a', before: 'day-03-b', beforeStatus: storm(4) }), seen],
    leaves: [f({ promise: 'D7', status: storm(6), painting: 'day-05-a', before: 'day-03-b', beforeStatus: storm(5) }), seen],
  },
  E36: {
    takes: [f({ promise: 'I5b' }), seen],
    leaves: [f({ promise: 'I5' }), seen],
  },
  E37: {
    takes: [f({ promise: 'B3', part: 'storm fills its cycle' }), seen],
    leaves: [f({ promise: 'B3', detail: 'ovulation then late' }), seen],
  },
};

describe('known findings', () => {
  it('has a case for every open finding', () => {
    expect(Object.keys(CASES).sort()).toEqual(Object.keys(KNOWN_CAUSES).sort());
  });

  it.each(Object.entries(CASES))('%s takes its own cause', (id, { takes }) => {
    expect(knownFinding(...takes)).toBe(id);
  });

  it.each(Object.entries(CASES))('%s leaves a near miss as new', (_, { leaves }) => {
    expect(knownFinding(...leaves)).toBeNull();
  });
});
