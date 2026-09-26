import { CycleStatus } from './cycleStatus';
import { ForecastPhase, getStatusPhase } from './forecast';
import { DayLog, JournalSky, Phase } from './types';
import { getDayWeather } from './weather';

export const MAX_MOODS = 4;

// A journal page is written for today only, and locked once saved.
// 'write': today, nothing saved yet. 'read': a saved or skipped page.
// 'empty': a past day nobody wrote about. 'future': a day that hasn't come yet.
export type JournalMode = 'write' | 'read' | 'empty' | 'future';

export function getJournalMode(dateISO: string, todayISO: string, log: DayLog | undefined): JournalMode {
  if (dateISO > todayISO) return 'future';
  if (log) return 'read';
  return dateISO === todayISO ? 'write' : 'empty';
}

// Adds the mood, or removes it if already picked. Past the limit, nothing changes.
export function toggleMood(moods: string[], id: string): string[] {
  if (moods.includes(id)) return moods.filter((m) => m !== id);
  return moods.length < MAX_MOODS ? [...moods, id] : moods;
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
