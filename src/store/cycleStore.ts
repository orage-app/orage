import { create } from 'zustand';
import { addStorm, CycleLog, deleteStorm, editStorm, repairCycleLog, StormResult } from '../domain/stormLog';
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
  // Storm log changes follow the rules in domain/stormLog; each returns false if it was refused.
  // Storms are addressed by their place in the log, oldest first (the current cycle's is last).
  addStorm: (storm: CycleRecord, todayISO: string) => boolean;
  editStorm: (index: number, storm: CycleRecord, todayISO: string) => boolean;
  deleteStorm: (index: number) => boolean;
  setCurrentPeriodStart: (date: string) => void; // correct the current storm's start (Settings)
  clearAll: () => void;
}

// Reads the saved cycles, repairing logs saved before the storm rules existed (e.g. several
// cycles starting on the same day), and writes the repair back so it runs once.
function loadCycleLog(): { currentCycle: CurrentCycle | null; history: CycleRecord[] } {
  const currentCycle = getJSON<CurrentCycle>(CURRENT_CYCLE_KEY) ?? null;
  const history = getJSON<CycleRecord[]>(HISTORY_KEY) ?? [];
  if (!currentCycle) return { currentCycle, history };

  const saved: CycleLog = { currentCycle, history };
  const repaired = repairCycleLog(saved);
  if (repaired !== saved) {
    setJSON(HISTORY_KEY, repaired.history);
    setJSON(CURRENT_CYCLE_KEY, repaired.currentCycle);
  }
  return repaired;
}

export const useCycleStore = create<CycleStore>((set, get) => {
  const applyStormChange = (change: (log: CycleLog) => StormResult): boolean => {
    const { currentCycle, history } = get();
    if (!currentCycle) return false;
    const result = change({ currentCycle, history });
    if (!result.ok) return false;

    setJSON(HISTORY_KEY, result.log.history);
    setJSON(CURRENT_CYCLE_KEY, result.log.currentCycle);
    set(result.log);
    return true;
  };

  return {
    settings: getJSON<CycleSettings>(SETTINGS_KEY) ?? null,
    ...loadCycleLog(),

    completeOnboarding: (settings, currentCycle) => {
      setJSON(SETTINGS_KEY, settings);
      setJSON(CURRENT_CYCLE_KEY, currentCycle);
      set({ settings, currentCycle });
    },

    setSettings: (settings) => {
      setJSON(SETTINGS_KEY, settings);
      set({ settings });
    },

    addStorm: (storm, todayISO) => applyStormChange((log) => addStorm(log, storm, todayISO)),
    editStorm: (index, storm, todayISO) => applyStormChange((log) => editStorm(log, index, storm, todayISO)),
    deleteStorm: (index) => applyStormChange((log) => deleteStorm(log, index)),

    setCurrentPeriodStart: (date) => {
      const { currentCycle } = get();
      if (!currentCycle) return;
      const nextCurrentCycle: CurrentCycle = { ...currentCycle, periodStartDate: date };

      setJSON(CURRENT_CYCLE_KEY, nextCurrentCycle);
      set({ currentCycle: nextCurrentCycle });
    },

    clearAll: () => {
      removeKey(SETTINGS_KEY);
      removeKey(CURRENT_CYCLE_KEY);
      removeKey(HISTORY_KEY);
      set({ settings: null, currentCycle: null, history: [] });
    },
  };
});
