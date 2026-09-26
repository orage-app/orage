export type Phase = 'menstrual' | 'follicular' | 'ovulation' | 'luteal';

export interface CycleSettings {
  averageCycleLength: number; // onboarding fallback estimate, days
  averagePeriodLength: number; // onboarding fallback estimate, days
}

export interface CurrentCycle {
  periodStartDate: string; // ISO date, confirmed via "it started"
  periodEndDate?: string; // ISO date, confirmed via "it stopped"; undefined while still bleeding/unconfirmed
}

export interface CycleRecord {
  periodStartDate: string;
  periodEndDate?: string; // may be missing if a new start was confirmed without ever confirming the previous stop
}

export type FlowIntensity = 'spotting' | 'light' | 'medium' | 'heavy';

// The sky picked on a journal page, with the caption it was shown with.
export interface JournalSky {
  referenceDay: number; // illustration reference day
  variant: number; // index among that day's illustration variants
  phase: Phase | 'late';
  weather: string; // e.g. "Storm"
}

export interface DayLog {
  date: string; // ISO date, primary key
  sky?: JournalSky;
  mood?: string[]; // mood icon ids (src/content/moodIcons.ts), at most 4
  notes?: string;
  skipped?: boolean; // "I don't feel journaling today"
  flow?: FlowIntensity; // not collected by the journal yet
  symptoms?: string[]; // not collected by the journal yet
}

export type Season = 'winter' | 'spring' | 'summer' | 'autumn';

export interface PhaseOverview {
  summary: string;
  early: string;
  mid: string;
  late: string;
}

export interface PhaseTip {
  id: string;
  text: string;
  detail: string;
}

export interface PhaseContent {
  phase: Phase;
  season: Season;
  displayName: string; // e.g. "Winter"
  clinicalName: string; // e.g. "Menstrual Phase"
  skyMood: string;
  overview: PhaseOverview;
  eat: PhaseTip[];
  move: PhaseTip[];
  plan: PhaseTip[];
}
