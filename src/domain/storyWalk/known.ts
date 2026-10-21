// Open findings (docs/TEST_FINDINGS.md), each matched by its exact cause only
// (docs/features/story-tests.md §6): a failure with another cause is new, even under the same
// promise. Fixing a finding removes its entry here and its id from KNOWN in the tests. Tests only.
import { PaintingId, SKY_DAYS } from '../../content/skies';
import { LIGHT_RAIN_PAINTING } from '../skies';
import { AppState } from './app';
import { Failure, Morning } from './promises';

const GALE: PaintingId = 'day-05-b';
const STORM_RAIN: PaintingId = 'shared-backup-storm-rain';
const CLEARING: PaintingId = 'day-05-a';

interface Seen {
  state: AppState; // the app that morning
  prev: Morning | null;
}

type Status = Failure['status'];
const stormDayOf = (s: Status) => (s?.kind === 'period' ? s.dayOfPeriod : 0);
const stormDay = (f: Failure) => stormDayOf(f.status);
const lateOn = (s: Status) => s?.kind === 'late';

// The failure's day, or the day before it (a step between two days), shows `painting` where `where` says.
const shows = (f: Failure, painting: PaintingId, where: (s: Status) => boolean) =>
  (f.painting === painting && where(f.status)) || (f.before === painting && where(f.beforeStatus));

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
  // A storm past day 5 cycles through reference day 5's paintings (and, §9 Q4, a storm past its
  // usual length with no end doesn't stay on easing skies).
  E21: (f) =>
    f.part === 'overdue' ||
    ((f.promise === 'D3' || f.promise === 'D7') &&
      stormDay(f) > 5 &&
      !!f.painting &&
      !!f.before &&
      SKY_DAYS[5].includes(f.painting) &&
      SKY_DAYS[5].includes(f.before)),
  // The rain painting on late days.
  E22: (f) => ['D4', 'D7', 'D8'].includes(f.promise) && shows(f, STORM_RAIN, lateOn),
  // The light rain painting on storm day 5 and later, or a late day, unmarked.
  E27: (f) =>
    ['D3', 'D4', 'D5', 'D7', 'D8', 'E2'].includes(f.promise) && shows(f, LIGHT_RAIN_PAINTING, (s) => stormDayOf(s) >= 5 || lateOn(s)),
  // Gale on storm day 3.
  E28: (f) => (f.promise === 'D3' || f.promise === 'D7') && shows(f, GALE, (s) => stormDayOf(s) === 3),
  // A storm under 5 days ends on day 2–4's sky.
  E29: (f) =>
    (f.promise === 'D3' && f.part === 'last day' && stormDay(f) < 5) ||
    (f.promise === 'D7' && f.status?.kind !== 'period' && stormDayOf(f.beforeStatus) > 0 && stormDayOf(f.beforeStatus) < 5),
  // "Storm around <weekday>." instead of "Storm expected in ~N days."
  E30: (f) => f.promise === 'F1' && /^banner "Storm around [^"]+", expected "Storm expected in ~\d days\."$/.test(f.detail),
  // The list marks a rested page, the calendar doesn't.
  E31: (f, { state }) => f.promise === 'J5' && !!state.logsByDate[f.date]?.skipped,
  // Storm saves refused once a logged storm lies after today.
  E32: (f, seen) => f.promise === 'A2' && holdsTheFuture(seen.state),
  // The phone's date went back before something logged: Home and the Forecast disagree on today,
  // pickers reach after today, the strip and nudges read days logged "in the future".
  E33: (f, seen) => ['B2', 'B5', 'C1', 'C2', 'F2', 'I5', 'L2'].includes(f.promise) && holdsTheFuture(seen.state),
  // On the last on-time day, the range runs to tomorrow, which is already late.
  E34: (f, { prev }) => f.promise === 'B8' && !!prev && prev.screens.next.latest === f.date && prev.screens.next.expected === f.date,
  // Storm day 4's rain, then day 5's "Clearing", skipping easing.
  E35: (f) => f.promise === 'D7' && f.painting === CLEARING && stormDay(f) === 5,
  // A second journal nudge the same day once its time is moved later.
  E36: (f) => f.promise === 'I5b',
  // A storm logged about as long as its whole cycle: no room for the seasons, the next day reads
  // late (spring to autumn skipped).
  E37: (f) => f.part === 'storm fills its cycle',
};

export function knownFinding(f: Failure, seen: Seen): string | null {
  return Object.entries(KNOWN_CAUSES).find(([, cause]) => cause(f, seen))?.[0] ?? null;
}
