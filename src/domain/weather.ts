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

// The kind of sky a day has; every weather word in the UI derives from it.
export type WeatherKey =
  | 'storm'
  | 'clearing'
  | 'rising'
  | 'bright'
  | 'fullSun'
  | 'steady'
  | 'stormIncoming'
  | 'overcast';

// The first storm days are the storm itself; the rest are clearing.
const STORM_DAYS = 3;

export function getWeatherKey(status: CycleStatus): WeatherKey {
  if (status.kind === 'late') return 'overcast';
  if (status.kind === 'period') return status.dayOfPeriod <= STORM_DAYS ? 'storm' : 'clearing';

  switch (status.phase) {
    case 'follicular':
      return status.stage === 'early' ? 'rising' : 'bright';
    case 'ovulation':
      return 'fullSun';
    default:
      return status.stage === 'late' || status.daysUntilExpectedPeriod <= STORM_INCOMING_DAYS ? 'stormIncoming' : 'steady';
  }
}

// Home wording: how the day feels ("High energy", "Steady", …).
const HOME_WEATHER: Record<WeatherKey, DayWeather> = {
  storm: { icon: 'cloud-lightning', label: 'Storm' },
  clearing: { icon: 'cloud-drizzle', label: 'Clearing' },
  rising: { icon: 'sunrise', label: 'Rising' },
  bright: { icon: 'sun', label: 'High energy' },
  fullSun: { icon: 'sun', label: 'High energy' },
  steady: { icon: 'cloud-sun', label: 'Steady' },
  stormIncoming: { icon: 'cloud-lightning', label: 'Storm incoming' },
  overcast: { icon: 'cloud', label: 'Overcast' },
};

// Forecast and journal wording: the sky the day's painting shows ("Heavy storm", "Pink dawn", …).
export function getDayWeather(status: CycleStatus, dateISO: string): DayWeather {
  return getPaintingWeather(getPaintingForDate(dateISO, status.referenceDay));
}

export function getHomeWeather(status: CycleStatus): DayWeather {
  return HOME_WEATHER[getWeatherKey(status)];
}

// A day marked "Light rain" on Home's Update sheet: a little rain, not a storm. Storm days keep
// their own weather; the mark never changes the cycle.
export const LIGHT_RAIN: DayWeather = { icon: 'cloud-drizzle', label: 'Light rain' };

export function withLightRain(weather: DayWeather, status: CycleStatus, isLightRain: boolean): DayWeather {
  return isLightRain && status.kind !== 'period' ? LIGHT_RAIN : weather;
}
