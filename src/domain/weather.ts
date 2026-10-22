import { CycleStatus } from './cycleStatus';
import { getDayPainting, getPaintingWeather, LIGHT_RAIN_PAINTING } from './skies';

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
// "Pink dawn", …), light rain included.
export function getDayWeather(status: CycleStatus, dateISO: string, isLightRain = false): DayWeather {
  return getPaintingWeather(getDayPainting(dateISO, status, isLightRain));
}

// The word and icon of a day marked "Light rain" (its word read when shown).
export const LIGHT_RAIN: DayWeather = getPaintingWeather(LIGHT_RAIN_PAINTING);
