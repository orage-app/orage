import { CycleStatus } from './cycleStatus';
import { MOOD_ICONS, SEASON_MOODS } from '../content/moodIcons';
import { ForecastPhase, getStatusPhase } from './forecast';
import { getPhaseContent } from './phaseContent';
import { DayLog, JournalSky, Phase } from './types';
import { getDayWeather } from './weather';

export const MAX_MOODS = 4;

// The journal holds today plus every past day that has a page (written or skipped).
// Days nobody wrote about, and days still to come, can't be opened.
export function canOpenJournal(dateISO: string, todayISO: string, hasLog: boolean): boolean {
  return dateISO === todayISO || (dateISO < todayISO && hasLog);
}

// Journal days in order, oldest first, always ending on today.
export function getJournalDays(loggedDates: string[], todayISO: string): string[] {
  const past = loggedDates.filter((date) => date < todayISO);
  return [...new Set(past)].sort().concat(todayISO);
}

// The journal days on either side of a date, for the page arrows.
export function getNeighbourJournalDays(days: string[], dateISO: string): { previous?: string; next?: string } {
  return {
    previous: days.filter((d) => d < dateISO).at(-1),
    next: days.find((d) => d > dateISO),
  };
}

// Adds the mood, or removes it if already picked. Past the limit, nothing changes.
export function toggleMood(moods: string[], id: string): string[] {
  if (moods.includes(id)) return moods.filter((m) => m !== id);
  return moods.length < MAX_MOODS ? [...moods, id] : moods;
}

// Puts the mood in that slot instead of the one there (a full page can still change its mind).
// A mood already picked, or a slot that doesn't exist, changes nothing.
export function replaceMood(moods: string[], index: number, id: string): string[] {
  if (moods.includes(id) || index < 0 || index >= moods.length) return moods;
  return moods.map((m, i) => (i === index ? id : m));
}

// The moods on the page: the picked sky's season set first, then (after "more moods") the
// rest in registry order. An overdue storm is still before the storm, so it offers autumn's.
export function getMoodChoices(skyPhase: Phase | 'late' | undefined, showAll: boolean): string[] {
  const season = !skyPhase || skyPhase === 'late' ? 'autumn' : getPhaseContent(skyPhase).season;
  const offered = SEASON_MOODS[season];
  if (!showAll) return offered;
  return offered.concat(MOOD_ICONS.map((m) => m.id).filter((id) => !offered.includes(id)));
}

export type SkyChoice = Omit<JournalSky, 'variant'> & { isToday: boolean };

const CYCLE_ORDER: Phase[] = ['menstrual', 'follicular', 'ovulation', 'luteal'];

// One representative sky per phase, offered next to today's.
const PHASE_SKIES: Record<Phase, Omit<SkyChoice, 'isToday'>> = {
  menstrual: { phase: 'menstrual', referenceDay: 2, weather: 'Storm' },
  follicular: { phase: 'follicular', referenceDay: 10, weather: 'Bright' },
  ovulation: { phase: 'ovulation', referenceDay: 15, weather: 'Full sun' },
  luteal: { phase: 'luteal', referenceDay: 21, weather: 'Steady' },
};

export const SKY_CHOICE_COUNT = 4;

// Today's sky first, then the phases that follow it in the cycle, so the grid always
// offers every other season.
export function getSkyChoices(todayStatus: CycleStatus): SkyChoice[] {
  const todayPhase: ForecastPhase = getStatusPhase(todayStatus);
  const today: SkyChoice = {
    phase: todayPhase,
    referenceDay: todayStatus.referenceDay,
    weather: getDayWeather(todayStatus).label,
    isToday: true,
  };

  const start = todayPhase === 'late' ? 0 : CYCLE_ORDER.indexOf(todayPhase) + 1;
  const others: SkyChoice[] = [];
  for (let i = 0; others.length < SKY_CHOICE_COUNT - 1; i++) {
    const phase = CYCLE_ORDER[(start + i) % CYCLE_ORDER.length];
    if (phase !== todayPhase) others.push({ ...PHASE_SKIES[phase], isToday: false });
  }
  return [today, ...others];
}

export interface JournalDraft {
  sky?: JournalSky;
  mood: string[];
  notes: string;
}

// The page as saved: empty fields are left out.
export function buildDayLog(dateISO: string, draft: JournalDraft): DayLog {
  const notes = draft.notes.trim();
  return {
    date: dateISO,
    ...(draft.sky && { sky: draft.sky }),
    ...(draft.mood.length > 0 && { mood: draft.mood.slice(0, MAX_MOODS) }),
    ...(notes && { notes }),
  };
}

export function buildSkippedLog(dateISO: string): DayLog {
  return { date: dateISO, skipped: true };
}
