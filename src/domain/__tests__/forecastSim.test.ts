import { getEffectiveAverages } from '../cycleStats';
import { addDays } from '../dateMath';
import { generatePeople, SIM_SCENARIOS, SimScenario } from '../forecastSim/people';
import { scoreForecast, SimForecast, SimScore } from '../forecastSim/score';
import { CycleRecord } from '../types';

// The forecast on made-up people (design/research/forecast, FORECAST_MODEL.md §3): typical error,
// how often the real storm falls in the range, how often "late" shows for a storm on its way.
// Each scenario has limits the app's forecast must stay within, so it never silently gets worse.
// SIM_REPORT=1 npx jest forecastSim prints the table.

const PEOPLE = 200;
const SETTINGS = { averageCycleLength: 28, averagePeriodLength: 5 };

// The app's forecast as the simulation sees it: lengths in, expected length and on-time range out.
const appForecast: SimForecast = (lengths) => {
  const starts = ['2026-01-01'];
  for (const length of lengths) starts.push(addDays(starts[starts.length - 1], length));
  const history: CycleRecord[] = starts.slice(0, -1).map((periodStartDate) => ({ periodStartDate }));
  const { cycleLength, variationWindow } = getEffectiveAverages(history, starts[starts.length - 1], SETTINGS);
  return { centre: cycleLength, low: cycleLength - variationWindow, high: cycleLength + variationWindow };
};

// Today's model (plain mean, ±1–2 days), as measured in the research. Lower is better for
// errors, lateTooSoon and adaptation; coverage should rise towards 80%.
const LIMITS: Record<SimScenario, Partial<SimScore>> = {
  regular: { typicalError: 1.8, coverage: 69, lateTooSoon: 14.2 },
  variable: { typicalError: 5.1, coverage: 30, lateTooSoon: 33.4 },
  outlier125: { typicalError: 5.5, coverage: 27, lateTooSoon: 6.5 },
  missedLog: { typicalError: 2.4, coverage: 58, lateTooSoon: 6.8 },
  regime28to120: { typicalError: 41.8, coverage: 19, adaptation: 99, lateTooSoon: 76.1 },
  long120: { typicalError: 15.4, coverage: 9, lateTooSoon: 41.9 },
  perimenopause: { typicalError: 15.4, coverage: 25, lateTooSoon: 45.4 },
  adolescent: { typicalError: 7.9, coverage: 21, lateTooSoon: 22.1 },
  twoLongThenBack: { typicalError: 3.7, coverage: 36, lateTooSoon: 6.3 },
  postpartum: { typicalError: 5.4, coverage: 25, lateTooSoon: 0.9 },
};

const scores = Object.fromEntries(
  SIM_SCENARIOS.map((scenario) => [scenario, scoreForecast(appForecast, generatePeople(scenario, PEOPLE))])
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
