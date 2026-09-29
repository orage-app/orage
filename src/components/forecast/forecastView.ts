import { Ref, useMemo } from 'react';
import { MonthKey } from '../../domain/dateMath';
import { getForecastRange, PhaseGroup } from '../../domain/forecast';
import { CurrentCycle, CycleRecord, CycleSettings, DayLog } from '../../domain/types';

// What both Forecast views (list and calendar) take and expose, so the screen swaps one for the
// other. Each view only lays the days out; what a day says and opens lives in labels.ts.
export interface ForecastViewProps {
  settings: CycleSettings;
  currentCycle: CurrentCycle;
  history: CycleRecord[];
  lightRainDays: string[];
  logsByDate: Record<string, DayLog>;
  todayISO: string;
  earliest: MonthKey; // how far back the past goes
  latest: MonthKey; // how far ahead the forecast goes
  onOpenDay: (date: string) => void;
  onTodayVisibleChange: (visible: boolean) => void; // the screen shows "Today" while it's off screen
  ref?: Ref<ForecastViewHandle>;
}

export interface ForecastViewHandle {
  goToToday: () => void;
}

// The phase groups from fromISO to toISO, both included.
export function useForecastRange(
  { settings, currentCycle, history, todayISO, lightRainDays }: ForecastViewProps,
  fromISO: string,
  toISO: string
): PhaseGroup[] {
  return useMemo(
    () => getForecastRange(settings, currentCycle, history, fromISO, toISO, todayISO, lightRainDays),
    [settings, currentCycle, history, fromISO, toISO, todayISO, lightRainDays]
  );
}
