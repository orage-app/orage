import { freshApp, Onboarded } from '../storyWalk/app';
import { KNOWN_CAUSES, knownFinding } from '../storyWalk/known';
import { Failure, Morning } from '../storyWalk/promises';

// Each open finding excuses only its exact cause (docs/features/story-tests.md §6): here, a failure
// it must take and a near miss it must leave as new.

const app: Onboarded = {
  ...freshApp('2026-05-10'),
  settings: { averageCycleLength: 28, averagePeriodLength: 5 },
  log: { currentCycle: { periodStartDate: '2026-05-01', periodEndDate: '2026-05-05' }, history: [] },
  logsByDate: { '2026-05-08': { date: '2026-05-08', skipped: true }, '2026-05-09': { date: '2026-05-09', notes: 'x' } },
};
const back: Onboarded = { ...app, todayISO: '2026-04-20' }; // the phone's date went back before the storm
const seen: { state: Onboarded; prev: Morning | null } = { state: app, prev: null };
const f = (failure: Partial<Failure>): Failure => ({ promise: 'D3', date: '2026-05-10', detail: '', ...failure });

const CASES: Record<string, { takes: [Failure, typeof seen]; leaves: [Failure, typeof seen] }> = {
  E33: {
    takes: [f({ promise: 'B1' }), { state: back, prev: null }],
    leaves: [f({ promise: 'B1' }), seen],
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
