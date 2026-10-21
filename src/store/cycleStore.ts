import { create } from 'zustand';
import { checkCycleLog, checkSettings, FALLBACK_SETTINGS } from '../domain/dataValidation';
import { addStorm, CycleLog, deleteStorm, editStorm, followPhoneDay, StormResult } from '../domain/stormLog';
import { CurrentCycle, CycleRecord, CycleSettings } from '../domain/types';
import { getCheckedJSON, getJSON, removeKey, saveChecked, setAside, setJSON } from './storage';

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
  followToday: (todayISO: string) => void; // the phone's date went back a day: storms follow (followPhoneDay)
  clearAll: () => void;
  restore: (settings: CycleSettings, log: CycleLog) => void; // replaces everything (a backup)
}

// Reads the saved cycles through their check: anything unusable is set aside, and logs saved
// before the storm rules existed (e.g. several cycles starting on the same day) are repaired.
// What changed is written back, so it runs once.
function loadCycleLog(): { currentCycle: CurrentCycle | null; history: CycleRecord[] } {
  const { value, dropped } = checkCycleLog(getJSON(CURRENT_CYCLE_KEY), getJSON(HISTORY_KEY));
  if (dropped) {
    setAside(CURRENT_CYCLE_KEY);
    setAside(HISTORY_KEY);
  }
  saveChecked(CURRENT_CYCLE_KEY, value?.currentCycle);
  saveChecked(HISTORY_KEY, value?.history);
  return value ?? { currentCycle: null, history: [] };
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

  const cycleLog = loadCycleLog();
  const settings = getCheckedJSON(SETTINGS_KEY, checkSettings) ?? null;

  return {
    // A storm log never goes without settings: lost ones fall back to onboarding's.
    settings: settings ?? (cycleLog.currentCycle ? FALLBACK_SETTINGS : null),
    ...cycleLog,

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
    followToday: (todayISO) => {
      applyStormChange((log) => {
        const moved = followPhoneDay(log, todayISO);
        return moved ? { ok: true, log: moved } : { ok: false, reason: 'Nothing to move.' };
      });
    },

    restore: (settings, { currentCycle, history }) => {
      setJSON(SETTINGS_KEY, settings);
      setJSON(HISTORY_KEY, history);
      setJSON(CURRENT_CYCLE_KEY, currentCycle);
      set({ settings, currentCycle, history });
    },

    clearAll: () => {
      removeKey(SETTINGS_KEY);
      removeKey(CURRENT_CYCLE_KEY);
      removeKey(HISTORY_KEY);
      set({ settings: null, currentCycle: null, history: [] });
    },
  };
});
