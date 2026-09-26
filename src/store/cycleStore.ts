import { create } from 'zustand';
import { CurrentCycle, CycleRecord, CycleSettings } from '../domain/types';
import { getJSON, removeKey, setJSON } from './storage';

const SETTINGS_KEY = 'cycleSettings';
const CURRENT_CYCLE_KEY = 'currentCycle';
const HISTORY_KEY = 'cycleHistory';

interface CycleStore {
  settings: CycleSettings | null;
  currentCycle: CurrentCycle | null;
  history: CycleRecord[];
  completeOnboarding: (settings: CycleSettings, currentCycle: CurrentCycle) => void;
  setSettings: (settings: CycleSettings) => void;
  confirmPeriodStarted: (date: string) => void;
  setCurrentPeriodStart: (date: string) => void; // correct the current storm's start (Settings)
  confirmPeriodStopped: (date: string) => void;
  clearAll: () => void;
}

export const useCycleStore = create<CycleStore>((set, get) => ({
  settings: getJSON<CycleSettings>(SETTINGS_KEY) ?? null,
  currentCycle: getJSON<CurrentCycle>(CURRENT_CYCLE_KEY) ?? null,
  history: getJSON<CycleRecord[]>(HISTORY_KEY) ?? [],

  completeOnboarding: (settings, currentCycle) => {
    setJSON(SETTINGS_KEY, settings);
    setJSON(CURRENT_CYCLE_KEY, currentCycle);
    set({ settings, currentCycle });
  },

  setSettings: (settings) => {
    setJSON(SETTINGS_KEY, settings);
    set({ settings });
  },

  confirmPeriodStarted: (date) => {
    const { currentCycle, history } = get();
    const nextHistory = currentCycle ? [...history, currentCycle as CycleRecord] : history;
    const nextCurrentCycle: CurrentCycle = { periodStartDate: date };

    setJSON(HISTORY_KEY, nextHistory);
    setJSON(CURRENT_CYCLE_KEY, nextCurrentCycle);
    set({ history: nextHistory, currentCycle: nextCurrentCycle });
  },

  setCurrentPeriodStart: (date) => {
    const { currentCycle } = get();
    if (!currentCycle) return;
    const nextCurrentCycle: CurrentCycle = { ...currentCycle, periodStartDate: date };

    setJSON(CURRENT_CYCLE_KEY, nextCurrentCycle);
    set({ currentCycle: nextCurrentCycle });
  },

  confirmPeriodStopped: (date) => {
    const { currentCycle } = get();
    if (!currentCycle) return;
    const nextCurrentCycle: CurrentCycle = { ...currentCycle, periodEndDate: date };

    setJSON(CURRENT_CYCLE_KEY, nextCurrentCycle);
    set({ currentCycle: nextCurrentCycle });
  },

  clearAll: () => {
    removeKey(SETTINGS_KEY);
    removeKey(CURRENT_CYCLE_KEY);
    removeKey(HISTORY_KEY);
    set({ settings: null, currentCycle: null, history: [] });
  },
}));
