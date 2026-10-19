import { Ref, useMemo } from 'react';
import { addDays, MonthKey } from '../../domain/dateMath';
import { ForecastDayInfo, getForecastDayInfo, groupForecastDays, PhaseGroup } from '../../domain/forecast';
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
  onOpenStorm: (index: number) => void; // a logged storm, opened in Your cycles
  onTodayVisibleChange: (visible: boolean) => void; // the screen shows "Today" while it's off screen
  ref?: Ref<ForecastViewHandle>;
}

export interface ForecastViewHandle {
  goToToday: () => void;
}

// The phase groups from fromISO to toISO, both included. Days already worked out are kept until
// the cycle, light rain or today changes, so the calendar's month switches only compute their new
// days (a visited month comes back from the cache).
export function useForecastRange(
  { settings, currentCycle, history, todayISO, lightRainDays }: ForecastViewProps,
  fromISO: string,
  toISO: string
): PhaseGroup[] {
  const known = useMemo(
    () => new Map<string, ForecastDayInfo>(),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- a fresh cache whenever any of these change
    [settings, currentCycle, history, todayISO, lightRainDays]
  );
  return useMemo(() => {
    const days: ForecastDayInfo[] = [];
    for (let date = fromISO; date <= toISO; date = addDays(date, 1)) {
      let day = known.get(date);
      if (!day) {
        day = getForecastDayInfo(settings, currentCycle, history, date, todayISO, lightRainDays);
        known.set(date, day);
      }
      days.push(day);
    }
    return groupForecastDays(days);
  }, [known, fromISO, toISO, settings, currentCycle, history, todayISO, lightRainDays]);
}
