import { create } from 'zustand';
import { DayLog } from '../domain/types';
import { getJSON, setJSON } from './storage';

const DAY_LOGS_KEY = 'dayLogs';

type DayLogsByDate = Record<string, DayLog>;

interface LogStore {
  logsByDate: DayLogsByDate;
  getLog: (date: string) => DayLog | undefined;
  setLog: (log: DayLog) => void;
  clearLog: (date: string) => void;
  addLogs: (logs: DayLog[]) => void;
  clearAllLogs: () => void;
}

export const useLogStore = create<LogStore>((set, get) => ({
  logsByDate: getJSON<DayLogsByDate>(DAY_LOGS_KEY) ?? {},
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
    set({ logsByDate: {} });
  },
}));
