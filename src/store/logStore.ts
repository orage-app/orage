import { create } from 'zustand';
import { repairDayLogs } from '../domain/journal';
import { DayLog } from '../domain/types';
import { getJSON, setJSON } from './storage';

const DAY_LOGS_KEY = 'dayLogs';
// Days marked "Light rain" on Home's Update sheet. Kept apart from day logs: a day log is a
// journal page, and this mark must not open, lock or be overwritten by one.
const LIGHT_RAIN_KEY = 'lightRainDays';

type DayLogsByDate = Record<string, DayLog>;

// Reads the saved pages, giving skies saved before the painting ids their painting back, and
// writes the repair back so it runs once.
function loadDayLogs(): DayLogsByDate {
  const saved = getJSON<DayLogsByDate>(DAY_LOGS_KEY) ?? {};
  const repaired = repairDayLogs(saved);
  if (repaired !== saved) setJSON(DAY_LOGS_KEY, repaired);
  return repaired;
}

interface LogStore {
  logsByDate: DayLogsByDate;
  getLog: (date: string) => DayLog | undefined;
  setLog: (log: DayLog) => void;
  clearLog: (date: string) => void;
  addLogs: (logs: DayLog[]) => void;
  clearAllLogs: () => void;
  lightRainDays: string[];
  setLightRain: (date: string, on: boolean) => void;
}

export const useLogStore = create<LogStore>((set, get) => ({
  logsByDate: loadDayLogs(),
  getLog: (date) => get().logsByDate[date],
  setLog: (log) => {
    const next = { ...get().logsByDate, [log.date]: log };
    setJSON(DAY_LOGS_KEY, next);
    set({ logsByDate: next });
  },
  clearLog: (date) => {
    const next = { ...get().logsByDate };
    delete next[date];
    setJSON(DAY_LOGS_KEY, next);
    set({ logsByDate: next });
  },
  addLogs: (logs) => {
    const next = { ...get().logsByDate };
    for (const log of logs) next[log.date] = log;
    setJSON(DAY_LOGS_KEY, next);
    set({ logsByDate: next });
  },
  clearAllLogs: () => {
    setJSON(DAY_LOGS_KEY, {});
    setJSON(LIGHT_RAIN_KEY, []);
    set({ logsByDate: {}, lightRainDays: [] });
  },
  lightRainDays: getJSON<string[]>(LIGHT_RAIN_KEY) ?? [],
  setLightRain: (date, on) => {
    const others = get().lightRainDays.filter((d) => d !== date);
    const next = on ? [...others, date].sort() : others;
    setJSON(LIGHT_RAIN_KEY, next);
    set({ lightRainDays: next });
  },
}));
