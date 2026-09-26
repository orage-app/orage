import { DAY_CHIP_WORDS } from '../content/dayChips';
import { CycleStatus } from './cycleStatus';

// Names from the Orage icon set (src/components/icons/manifest.json).
export type WeatherIcon = 'cloud-lightning' | 'cloud-drizzle' | 'sunrise' | 'sun' | 'cloud-sun' | 'cloud';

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

const STORM_DAY_LABELS = ['Heavy storm', 'Peak storm', 'Storm'];

export function getWeatherKey(status: CycleStatus): WeatherKey {
  if (status.kind === 'late') return 'overcast';
  if (status.kind === 'period') return status.dayOfPeriod <= STORM_DAY_LABELS.length ? 'storm' : 'clearing';

  switch (status.phase) {
    case 'follicular':
      return status.stage === 'early' ? 'rising' : 'bright';
    case 'ovulation':
      return 'fullSun';
    default:
      return status.stage === 'late' || status.daysUntilExpectedPeriod <= STORM_INCOMING_DAYS ? 'stormIncoming' : 'steady';
  }
}

const WEATHER: Record<WeatherKey, { icon: WeatherIcon; label: string; homeLabel: string }> = {
  storm: { icon: 'cloud-lightning', label: 'Storm', homeLabel: 'Storm' },
  clearing: { icon: 'cloud-drizzle', label: 'Last drops', homeLabel: 'Clearing' },
  rising: { icon: 'sunrise', label: 'Rising', homeLabel: 'Rising' },
  bright: { icon: 'sun', label: 'Bright', homeLabel: 'High energy' },
  fullSun: { icon: 'sun', label: 'Full sun', homeLabel: 'High energy' },
  steady: { icon: 'cloud-sun', label: 'Steady', homeLabel: 'Steady' },
  stormIncoming: { icon: 'cloud-lightning', label: 'Storm incoming', homeLabel: 'Storm incoming' },
  overcast: { icon: 'cloud', label: 'Overcast', homeLabel: 'Overcast' },
};

// Forecast wording: storm days get their own word ("Heavy storm", "Peak storm", …).
export function getDayWeather(status: CycleStatus): DayWeather {
  const key = getWeatherKey(status);
  if (status.kind === 'period') {
    const { dayOfPeriod } = status;
    if (key === 'storm') return { icon: WEATHER.storm.icon, label: STORM_DAY_LABELS[dayOfPeriod - 1] };
    return { icon: WEATHER.clearing.icon, label: dayOfPeriod === 4 ? 'Clearing' : 'Last drops' };
  }
  return { icon: WEATHER[key].icon, label: WEATHER[key].label };
}

// Home wording: how the day feels ("High energy", "Steady", …).
export function getHomeWeather(status: CycleStatus): DayWeather {
  const { icon, homeLabel } = WEATHER[getWeatherKey(status)];
  return { icon, label: homeLabel };
}

export type ChipKind = 'energy' | 'focus' | 'mood';

export interface DayChip {
  kind: ChipKind;
  word: string;
}

export function getDayChips(status: CycleStatus): DayChip[] {
  const [energy, focus, mood] = DAY_CHIP_WORDS[getWeatherKey(status)];
  return [
    { kind: 'energy', word: energy },
    { kind: 'focus', word: focus },
    { kind: 'mood', word: mood },
  ];
}
