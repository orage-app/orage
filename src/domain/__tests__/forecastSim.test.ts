import { getEffectiveAverages } from '../cycleStats';
import { addDays } from '../dateMath';
import { generatePeople, SIM_ANSWERS, SIM_SCENARIOS, SimScenario } from '../forecastSim/people';
import { scoreForecast, SimForecast, SimScore } from '../forecastSim/score';
import { CycleRecord } from '../types';

// The forecast on made-up people (design/research/forecast, docs/features/forecast.md §3): typical error,
// how often the real storm falls in the range, how often "late" shows for a storm on its way.
// Each scenario has limits the app's forecast must stay within, so it never silently gets worse.
// SIM_REPORT=1 npx jest forecastSim prints the table.

const PEOPLE = 200;

// The app's forecast as the simulation sees it: lengths in, expected length and on-time range out.
const appForecast = (answer: number): SimForecast => (lengths) => {
  const settings = { averageCycleLength: answer, averagePeriodLength: 5 };
  const starts = ['2026-01-01'];
  for (const length of lengths) starts.push(addDays(starts[starts.length - 1], length));
  const history: CycleRecord[] = starts.slice(0, -1).map((periodStartDate) => ({ periodStartDate }));
  const { cycleLength, earliestLength, latestLength } = getEffectiveAverages(history, starts[starts.length - 1], settings);
  return { centre: cycleLength, low: earliestLength, high: latestLength };
};

// The model's scores (docs/features/forecast.md §3), with a little room. Lower is better for errors,
// lateTooSoon and adaptation; coverage aims at ~80% (more is a range wider than needed).
// The plain mean of every cycle with ±1–2 days it replaced (2026-10-12), for comparison:
// error 1.7 / 5.0 / 5.4 / 2.3 / 41.7 / 15.3 / 15.3 / 7.8 / 3.6 / 5.3, coverage 70 / 31 / 28 / 60 /
// 20 / 10 / 26 / 22 / 37 / 26, in the order below. Perimenopause is its one small loss (15.9 days),
// for a range that holds 58% of real starts instead of 26%.
const LIMITS: Record<SimScenario, Partial<SimScore>> = {
  regular: { typicalError: 1.75, coverage: 88, lateTooSoon: 4.5 },
  variable: { typicalError: 5.1, coverage: 77, lateTooSoon: 10 },
  outlier125: { typicalError: 1.75, coverage: 89, lateTooSoon: 4.5 },
  missedLog: { typicalError: 1.7, coverage: 90, lateTooSoon: 4 },
  regime28to120: { typicalError: 22.5, coverage: 77, lateTooSoon: 18.5, adaptation: 3 },
  long120: { typicalError: 15.5, coverage: 77, lateTooSoon: 12 },
  perimenopause: { typicalError: 16.0, coverage: 58, lateTooSoon: 33 },
  adolescent: { typicalError: 6.9, coverage: 78, lateTooSoon: 13 },
  twoLongThenBack: { typicalError: 1.85, coverage: 91, lateTooSoon: 3.5 },
  postpartum: { typicalError: 2.6, coverage: 91, lateTooSoon: 2.5 },
};

const scores = Object.fromEntries(
  SIM_SCENARIOS.map((scenario) => [scenario, scoreForecast(appForecast(SIM_ANSWERS[scenario]), generatePeople(scenario, PEOPLE))])
) as Record<SimScenario, SimScore>;

if (process.env.SIM_REPORT) {
  const rows = SIM_SCENARIOS.map((s) => {
    const r = scores[s];
    return `| ${s} | ${r.typicalError.toFixed(2)} | ${r.shortHistoryError.toFixed(2)} | ${r.coverage.toFixed(1)} | ${r.lateTooSoon.toFixed(1)} | ${r.width.toFixed(1)} | ${r.adaptation ?? ''} |`;
  });
  console.log(['| scenario | error | error 3–6 | coverage % | late too soon % | width | adaptation |', ...rows].join('\n'));
}

describe('forecast simulation', () => {
  it.each(SIM_SCENARIOS)('%s stays within its limits', (scenario) => {
    const score = scores[scenario];
    const limit = LIMITS[scenario];
    if (limit.typicalError !== undefined) expect(score.typicalError).toBeLessThanOrEqual(limit.typicalError);
    if (limit.coverage !== undefined) expect(score.coverage).toBeGreaterThanOrEqual(limit.coverage);
    if (limit.lateTooSoon !== undefined) expect(score.lateTooSoon).toBeLessThanOrEqual(limit.lateTooSoon);
    if (limit.adaptation !== undefined) expect(score.adaptation).toBeLessThanOrEqual(limit.adaptation);
  });

  it('gives the same people on every run', () => {
    expect(generatePeople('regular', 3)).toEqual(generatePeople('regular', 3));
    expect(generatePeople('regular', 1)[0].lengths).toHaveLength(20);
  });
});
