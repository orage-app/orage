import { formatLongDate, formatMonthDay } from '../../domain/dateMath';
import { ForecastDay, ForecastPhase, PhaseGroup } from '../../domain/forecast';
import { canOpenJournal } from '../../domain/journal';
import { getPhaseContent, getPhaseLabel } from '../../domain/phaseContent';
import { findStormOn } from '../../domain/stormLog';
import { t } from '../../i18n';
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
  const dates = first === last ? formatMonthDay(first) : t('date.range', { from: formatMonthDay(first), to: formatMonthDay(last) });
  const label = `${phaseName(group.phase)} · ${dates}`;
  return group.isEstimated ? `${label} · ${t('forecast.estimated')}` : label;
}

// "Day 12": the day's place in its cycle.
export function cycleDayLabel(day: ForecastDay): string {
  return t('cycle.dayN', { day: day.cycleDay });
}

// "Tuesday, June 10, day 12, Storm incoming, today": what a screen reader says for a day (the
// Calendar adds ", journal page" for a day with a written page, which it marks with a dot).
export function dayA11yLabel(day: ForecastDay, written = false): string {
  const parts = [formatLongDate(day.date), t('forecast.a11y.day', { day: day.cycleDay }), day.weather.label];
  if (day.isToday) parts.push(t('forecast.a11y.today'));
  if (written) parts.push(t('forecast.a11y.journalPage'));
  return parts.join(', ');
}

export interface JournalLink {
  canOpen: boolean; // today, or a past day with a page
  hasPage: boolean; // a page was written or let rest that day
  label: string;
}

// Whether a day opens its journal page, and how the link reads.
export function journalLink(dateISO: string, todayISO: string, logsByDate: Record<string, DayLog>): JournalLink {
  const hasPage = !!logsByDate[dateISO];
  return {
    canOpen: canOpenJournal(dateISO, todayISO, hasPage),
    hasPage,
    label: hasPage ? t('forecast.openJournalPage') : t('forecast.writeTodaysPage'),
  };
}

// The logged storm a day sits inside (index, oldest first), opened in Your cycles; null when the
// day isn't part of one. Storms are only seen here, changed in Your cycles.
export function stormLink(dateISO: string, todayISO: string, currentCycle: CurrentCycle, history: CycleRecord[]): number | null {
  return findStormOn({ currentCycle, history }, dateISO, todayISO);
}
