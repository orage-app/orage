import { CycleStatus } from './cycleStatus';
import { getPaintingForDate, getPaintingWeather } from './skies';

// Names from the Orage icon set (src/components/icons/manifest.json).
export type WeatherIcon =
  | 'cloud-lightning'
  | 'cloud-rain'
  | 'cloud-drizzle'
  | 'sunrise'
  | 'sun'
  | 'cloud-sun'
  | 'cloud'
  | 'cloud-moon'
  | 'wind';

export interface DayWeather {
  icon: WeatherIcon;
  label: string;
}

export const STORM_INCOMING_DAYS = 3;

// Every day's word and icon (Home, Forecast, journal): the sky its painting shows ("Heavy storm",
// "Pink dawn", …).
export function getDayWeather(status: CycleStatus, dateISO: string): DayWeather {
  return getPaintingWeather(getPaintingForDate(dateISO, status.referenceDay));
}

// A day marked "Light rain" on Home's Update sheet: a little rain, not a storm. Storm days keep
// their own weather; the mark never changes the cycle.
export const LIGHT_RAIN: DayWeather = { icon: 'cloud-drizzle', label: 'Light rain' };

export function withLightRain(weather: DayWeather, status: CycleStatus, isLightRain: boolean): DayWeather {
  return isLightRain && status.kind !== 'period' ? LIGHT_RAIN : weather;
}
