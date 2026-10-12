// Scores a forecast on made-up people (tests only): for each person, from their third cycle on,
// the forecast sees the cycles so far and predicts the next one's length and range.
import { SimPerson } from './people';

export interface SimPrediction {
  centre: number; // expected length, days
  low: number; // range of lengths the forecast calls on time, days
  high: number;
}

export type SimForecast = (lengths: number[]) => SimPrediction;

export interface SimScore {
  typicalError: number; // mean absolute error of the rounded centre, days
  shortHistoryError: number; // the same with 3 to 6 cycles known
  coverage: number; // % of real lengths inside the range
  lateTooSoon: number; // % of real lengths past the range ("late" shown for a storm that was on its way)
  width: number; // mean range width, days
  adaptation?: number; // median cycles after a change until the centre is within 10% (99: never)
}

export const SIM_FIRST_SCORED = 3;

export function scoreForecast(forecast: SimForecast, people: SimPerson[]): SimScore {
  let error = 0;
  let shortError = 0;
  let shortCount = 0;
  let covered = 0;
  let late = 0;
  let width = 0;
  let count = 0;
  const lags: number[] = [];

  for (const { lengths, skip, change } of people) {
    let lag: number | null = null;
    for (let t = SIM_FIRST_SCORED; t < lengths.length; t++) {
      const prediction = forecast(lengths.slice(0, t));
      const centre = Math.round(prediction.centre);
      const low = Math.floor(prediction.low + 1e-9);
      const high = Math.ceil(prediction.high - 1e-9);
      const actual = lengths[t];
      if (change !== undefined && t >= change && lag === null && Math.abs(centre - actual) <= 0.1 * actual) {
        lag = t - change;
      }
      if (skip?.has(t)) continue;
      const e = Math.abs(centre - actual);
      error += e;
      covered += actual >= low && actual <= high ? 1 : 0;
      late += actual > high ? 1 : 0;
      width += high - low;
      count++;
      if (t <= 6) {
        shortError += e;
        shortCount++;
      }
    }
    if (change !== undefined) lags.push(lag ?? 99);
  }

  lags.sort((a, b) => a - b);
  return {
    typicalError: error / count,
    shortHistoryError: shortError / shortCount,
    coverage: (100 * covered) / count,
    lateTooSoon: (100 * late) / count,
    width: width / count,
    ...(lags.length > 0 && { adaptation: lags[Math.floor(lags.length / 2)] }),
  };
}
