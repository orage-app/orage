import { create } from 'zustand';
import { getJSON, removeKey, setJSON } from './storage';

const FORECAST_VIEW_KEY = 'forecastView';

export type ForecastView = 'list' | 'calendar';

interface PrefsStore {
  forecastView: ForecastView; // the Forecast opens on the view last picked, the list at first
  setForecastView: (view: ForecastView) => void;
  clearPrefs: () => void;
}

export const usePrefsStore = create<PrefsStore>((set) => ({
  forecastView: getJSON<ForecastView>(FORECAST_VIEW_KEY) ?? 'list',

  setForecastView: (forecastView) => {
    setJSON(FORECAST_VIEW_KEY, forecastView);
    set({ forecastView });
  },

  clearPrefs: () => {
    removeKey(FORECAST_VIEW_KEY);
    set({ forecastView: 'list' });
  },
}));
