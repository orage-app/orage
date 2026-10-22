// Open findings (docs/TEST_FINDINGS.md), each matched by its exact cause only
// (docs/features/story-tests.md §6): a failure with another cause is new, even under the same
// promise. Fixing a finding removes its entry here and its id from KNOWN in the tests. Tests only.
import { AppState } from './app';
import { Failure, Morning } from './promises';

interface Seen {
  state: AppState; // the app that morning
  prev: Morning | null;
}

// Anything the app holds dated after today: the phone's date went back.
function holdsTheFuture({ log, logsByDate, lightRainDays, todayISO }: AppState): boolean {
  const storms = log ? [...log.history, log.currentCycle] : [];
  return (
    storms.some((s) => (s.periodEndDate ?? s.periodStartDate) > todayISO) ||
    Object.keys(logsByDate).some((d) => d > todayISO) ||
    lightRainDays.some((d) => d > todayISO)
  );
}

// Each open finding: does this failure come from its exact cause?
export const KNOWN_CAUSES: Record<string, (f: Failure, seen: Seen) => boolean> = {
  // A wrong clock (two days or more back; one day moves the storms, followPhoneDay): the Forecast
  // reads storm day 1 on several days before a storm logged after today, and the strip and nudges
  // read light rain and pages dated after today.
  E33: (f, seen) => ['B1', 'F2', 'I5'].includes(f.promise) && holdsTheFuture(seen.state),
};

export function knownFinding(f: Failure, seen: Seen): string | null {
  return Object.entries(KNOWN_CAUSES).find(([, cause]) => cause(f, seen))?.[0] ?? null;
}
