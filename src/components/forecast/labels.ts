import { formatLongDate, formatMonthDay } from '../../domain/dateMath';
import { ForecastDay, ForecastPhase, PhaseGroup } from '../../domain/forecast';
import { canOpenJournal, isWrittenPage } from '../../domain/journal';
import { getPhaseContent, getPhaseLabel } from '../../domain/phaseContent';
import { findStormOn } from '../../domain/stormLog';
import { CurrentCycle, CycleRecord, DayLog } from '../../domain/types';

// Season first, the clinical name only as the quiet second word ("Autumn · Luteal").
export function phaseName(phase: ForecastPhase): string {
  return phase === 'late' ? getPhaseLabel('late') : `${getPhaseContent(phase).displayName} · ${getPhaseLabel(phase)}`;
}

// The season alone, for the calendar's legend ("Autumn", "Between seasons").
export function seasonName(phase: ForecastPhase): string {
  return phase === 'late' ? getPhaseLabel('late') : getPhaseContent(phase).displayName;
}

// "Autumn · Luteal · Sep 16 – Oct 1": the list's group header, dated since it runs across months.
export function groupDatesLabel(group: PhaseGroup): string {
  const first = group.days[0].date;
  const last = group.days[group.days.length - 1].date;
  const dates = first === last ? formatMonthDay(first) : `${formatMonthDay(first)} – ${formatMonthDay(last)}`;
  return `${phaseName(group.phase)} · ${dates}${group.isEstimated ? ' · estimated' : ''}`;
}

// "Day 12": the day's place in its cycle.
export function cycleDayLabel(day: ForecastDay): string {
  return `Day ${day.cycleDay}`;
}

// "Tuesday, June 10, day 12, Storm incoming, today": what a screen reader says for a day (the
// Calendar adds ", journal page" for a day with a written page, which it marks with a dot).
export function dayA11yLabel(day: ForecastDay, written = false): string {
  const marks = `${day.isToday ? ', today' : ''}${written ? ', journal page' : ''}`;
  return `${formatLongDate(day.date)}, day ${day.cycleDay}, ${day.weather.label}${marks}`;
}

export interface JournalLink {
  canOpen: boolean; // today, or a past day with a page
  hasPage: boolean; // a page was written or let rest that day
  written: boolean; // a written page, not a rested one: the list's notebook, like the calendar's dot
  label: string;
}

// Whether a day opens its journal page, and how the link reads.
export function journalLink(dateISO: string, todayISO: string, logsByDate: Record<string, DayLog>): JournalLink {
  const hasPage = !!logsByDate[dateISO];
  return {
    canOpen: canOpenJournal(dateISO, todayISO, hasPage),
    hasPage,
    written: isWrittenPage(logsByDate[dateISO]),
    label: hasPage ? 'Open the journal page' : 'Write today’s page',
  };
}

// The logged storm a day sits inside (index, oldest first), opened in Your cycles; null when the
// day isn't part of one. Storms are only seen here, changed in Your cycles.
export function stormLink(dateISO: string, todayISO: string, currentCycle: CurrentCycle, history: CycleRecord[]): number | null {
  return findStormOn({ currentCycle, history }, dateISO, todayISO);
}
