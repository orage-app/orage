import { CycleStatus } from './cycleStatus';
import { MOOD_ICONS, SEASON_MOODS } from '../content/moodIcons';
import { ForecastPhase, getStatusPhase } from './forecast';
import { getPhaseContent } from './phaseContent';
import { DayLog, JournalSky, Phase } from './types';
import type { PaintingId } from '../content/skies';
import { getPaintingWeather } from './skies';
import { addDays, formatFullMonthDay } from './dateMath';
import { t } from '../i18n';

export const MAX_MOODS = 4;

// The journal holds today plus every past day that has a page (written or skipped).
// Days nobody wrote about, and days still to come, can't be opened.
export function canOpenJournal(dateISO: string, todayISO: string, hasLog: boolean): boolean {
  return dateISO === todayISO || (dateISO < todayISO && hasLog);
}

// Only today's saved page can be changed (tester T14): a written one, or a rested one written
// after all. Past pages stay as they were saved.
export function canEditPage(dateISO: string, todayISO: string, log: DayLog | undefined): boolean {
  return !!log && dateISO === todayISO;
}

// The page the journal opens on when asked for a date: that one if it can open, else today.
export function getJournalOpenDate(
  requested: string | undefined,
  todayISO: string,
  logsByDate: Record<string, DayLog>
): string {
  return requested && canOpenJournal(requested, todayISO, !!logsByDate[requested]) ? requested : todayISO;
}

// A page asked for while the journal is open (a journal reminder tapped): stay on the page shown,
// turn to the new one, or ask first when that would drop an unsaved draft (TEST_FINDINGS E41).
// todayISO is the clock's day at the request: the shared today may not have caught up yet after a
// night in the background, and the new day would read as a day to come.
export type PageRequest = { kind: 'stay' } | { kind: 'turn' | 'ask'; date: string };

export function getPageRequest(
  requested: string | undefined,
  shownDate: string,
  draft: JournalDraft,
  draftDate: string | undefined,
  todayISO: string,
  logsByDate: Record<string, DayLog>
): PageRequest {
  const date = getJournalOpenDate(requested, todayISO, logsByDate);
  if (date === shownDate) return { kind: 'stay' };
  return { kind: hasUnsavedDraft(draft, draftDate, logsByDate) ? 'ask' : 'turn', date };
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

export type SkyChoice = JournalSky & { isToday: boolean };

const CYCLE_ORDER: Phase[] = ['menstrual', 'follicular', 'ovulation', 'luteal'];

// One representative painting per phase, offered next to today's.
const PHASE_PAINTINGS: Record<Phase, PaintingId> = {
  menstrual: 'day-02-a',
  follicular: 'day-13-a',
  ovulation: 'day-15-a',
  luteal: 'day-21-b',
};

function skyOf(painting: PaintingId, phase: ForecastPhase): JournalSky {
  return { painting, phase, weather: getPaintingWeather(painting).label };
}

export const SKY_CHOICE_COUNT = 4;

// Today's sky first, then the phases that follow it in the cycle, so the grid always
// offers every other season.
// Today's card shows the painting Home's sky shows (todayPainting, light rain included).
export function getSkyChoices(todayStatus: CycleStatus, todayPainting: PaintingId): SkyChoice[] {
  const todayPhase: ForecastPhase = getStatusPhase(todayStatus);
  const today: SkyChoice = { ...skyOf(todayPainting, todayPhase), isToday: true };

  const start = todayPhase === 'late' ? 0 : CYCLE_ORDER.indexOf(todayPhase) + 1;
  const others: SkyChoice[] = [];
  for (let i = 0; others.length < SKY_CHOICE_COUNT - 1; i++) {
    const phase = CYCLE_ORDER[(start + i) % CYCLE_ORDER.length];
    if (phase !== todayPhase) others.push({ ...skyOf(PHASE_PAINTINGS[phase], phase), isToday: false });
  }
  return [today, ...others];
}

// Changing a page: its saved sky stays on offer, as a fifth card when today's cards no longer
// hold it (a storm logged after the page was written changes today's sky), so it can be kept.
export function withSavedSky(choices: SkyChoice[], saved: JournalSky | undefined): SkyChoice[] {
  if (!saved || choices.some((c) => c.painting === saved.painting)) return choices;
  return [...choices, { ...saved, isToday: false }];
}

export interface JournalDraft {
  sky?: JournalSky;
  mood: string[];
  notes: string;
}

export function hasDraft(draft: JournalDraft): boolean {
  return !!draft.sky || draft.mood.length > 0 || draft.notes.trim().length > 0;
}

// A saved page as a draft, to change it: a rested page starts empty.
export function draftFromPage(log: DayLog): JournalDraft {
  if (log.skipped) return { mood: [], notes: '' };
  return { ...(log.sky && { sky: log.sky }), mood: log.mood ?? [], notes: log.notes ?? '' };
}

// Whether saving the draft would change the saved page (or write one where there's none).
export function draftChangesPage(draft: JournalDraft, dateISO: string, saved: DayLog | undefined): boolean {
  if (!saved || saved.skipped) return hasDraft(draft);
  return JSON.stringify(buildDayLog(dateISO, draft)) !== JSON.stringify(buildDayLog(dateISO, draftFromPage(saved)));
}

// A draft belongs to the page it was started on (today's) and stays unsaved until that page is
// saved as it is, whichever page the journal shows meanwhile (the day arrows can go to a past
// one). Changing today's saved page counts once it differs from what's saved (T14).
export function hasUnsavedDraft(
  draft: JournalDraft,
  draftDate: string | undefined,
  logsByDate: Record<string, DayLog>
): boolean {
  return draftDate !== undefined && draftChangesPage(draft, draftDate, logsByDate[draftDate]);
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

// A page with something written on it, not one left to rest ("I don't feel like journaling today").
export function isWrittenPage(log: DayLog | undefined): boolean {
  return !!log && !log.skipped;
}

// The headings over a page's moods and note: today's page asks, a past page looks back.
export function getPagePrompts(dateISO: string, todayISO: string): { mood: string; note: string } {
  return dateISO === todayISO
    ? { mood: t('journal.moodPrompt'), note: t('journal.notePrompt') }
    : { mood: t('journal.moodPast'), note: t('journal.notePast') };
}

// One step at a time; the last one shows the whole page as it will be saved.
export const JOURNAL_STEPS = ['intro', 'sky', 'mood', 'note', 'review'] as const;
export type JournalStep = (typeof JOURNAL_STEPS)[number];

// Back on the sky step returns to the opening page, whose day arrows lead to other pages: a draft
// kept there was out of sight, so with anything picked Back asks first, and the draft is dropped.
// Changing a saved page, Back there returns to the page as saved: it asks only once something
// changed (T14).
export function backAsksFirst(step: JournalStep, draft: JournalDraft, saved?: DayLog): boolean {
  return step === 'sky' && draftChangesPage(draft, saved?.date ?? '', saved);
}

export type JournalConfirm = 'skip' | 'leave' | 'back' | 'turn';

// The journal's confirm cards. Cancel stays on the page, so its label says so.
// 'turn' names the draft's day: "yesterday" after a night, else its date (pageDay).
// While changing a saved page, Back and Close speak of the changes, not of the page (T14).
export function getJournalConfirmCopy(
  confirm: JournalConfirm,
  pageDay?: { date: string; todayISO: string },
  editing = false
): { message: string; confirmLabel: string; cancelLabel: string } {
  const olderPage = confirm === 'turn' && pageDay && pageDay.date !== addDays(pageDay.todayISO, -1);
  return {
    message: olderPage
      ? t('journal.confirm.turn.messageOn', { date: formatFullMonthDay(pageDay.date) })
      : editing && confirm === 'back'
        ? t('journal.confirm.back.messageEdit')
        : editing && confirm === 'leave'
          ? t('journal.confirm.leave.messageEdit')
          : t(`journal.confirm.${confirm}.message`),
    confirmLabel: t(`journal.confirm.${confirm}.confirm`),
    cancelLabel: t(`journal.confirm.${confirm}.cancel`),
  };
}
