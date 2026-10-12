import { create } from 'zustand';
import { checkDayLogs, checkLightRainDays, DayLogsByDate } from '../domain/dataValidation';
import { DayLog } from '../domain/types';
import { getCheckedJSON, setJSON } from './storage';

const DAY_LOGS_KEY = 'dayLogs';
// Days marked "Light rain" on Home's Update sheet. Kept apart from day logs: a day log is a
// journal page, and this mark must not open, lock or be overwritten by one.
const LIGHT_RAIN_KEY = 'lightRainDays';

// Reads the saved pages through their check: a page that can't be used is dropped (the saved
// pages set aside first), and skies saved before the painting ids get their painting back.
function loadDayLogs(): DayLogsByDate {
  return getCheckedJSON(DAY_LOGS_KEY, checkDayLogs) ?? {};
}

interface LogStore {
  logsByDate: DayLogsByDate;
  getLog: (date: string) => DayLog | undefined;
  setLog: (log: DayLog) => void;
  clearLog: (date: string) => void;
  addLogs: (logs: DayLog[]) => void;
  clearAllLogs: () => void;
  restore: (logsByDate: DayLogsByDate, lightRainDays: string[]) => void; // replaces everything (a backup)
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
  restore: (logsByDate, lightRainDays) => {
    setJSON(DAY_LOGS_KEY, logsByDate);
    setJSON(LIGHT_RAIN_KEY, lightRainDays);
    set({ logsByDate, lightRainDays });
  },
  lightRainDays: getCheckedJSON(LIGHT_RAIN_KEY, checkLightRainDays) ?? [],
  setLightRain: (date, on) => {
    const others = get().lightRainDays.filter((d) => d !== date);
    const next = on ? [...others, date].sort() : others;
    setJSON(LIGHT_RAIN_KEY, next);
    set({ lightRainDays: next });
  },
}));
