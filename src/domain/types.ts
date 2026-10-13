import type { PaintingId } from '../content/skies';
export type Phase = 'menstrual' | 'follicular' | 'ovulation' | 'luteal';

export interface CycleSettings {
  averageCycleLength: number; // onboarding fallback estimate, days
  averagePeriodLength: number; // onboarding fallback estimate, days
  cycleVaries?: boolean; // onboarding's "It varies a lot": the forecast starts wide, from ~29 days
  keptLongCycles?: string[]; // starts of long cycles the person said had no missed storm (Your cycles)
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
  painting: PaintingId; // the sky painting (src/content/skies.ts)
  phase: Phase | 'late';
  weather: string; // the painting's word when saved, e.g. "Heavy storm"
}

export interface DayLog {
  date: string; // ISO date, primary key
  sky?: JournalSky;
  mood?: string[]; // mood icon ids (src/content/moodIcons.ts), at most 4
  notes?: string;
  skipped?: boolean; // "I don't feel like journaling today"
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

// A short "why" above each tip tab on the Season screen.
export interface PhaseIntro {
  eat: string;
  move: string;
  plan: string;
}

export interface PhaseTip {
  id: string;
  text: string;
  detail: string;
}

export type PhaseTraitKind = 'energy' | 'focus' | 'mood';

// A short word pair describing the season, shown as a chip ("Rising energy").
export interface PhaseTrait {
  id: string;
  kind: PhaseTraitKind;
  label: string;
}

export interface PhaseContent {
  phase: Phase;
  season: Season;
  displayName: string; // e.g. "Winter"
  clinicalName: string; // e.g. "Menstrual Phase"
  skyMood: string;
  overview: PhaseOverview;
  intro: PhaseIntro;
  traits: PhaseTrait[]; // energy · focus · mood
  eat: PhaseTip[];
  move: PhaseTip[];
  plan: PhaseTip[];
}
