import { CycleStatus } from './cycleStatus';

// Lucide icon names, so the UI can swap its placeholders for real icons later.
export type WeatherIcon = 'cloud-lightning' | 'cloud-drizzle' | 'sunrise' | 'sun' | 'cloud-sun' | 'cloud';

export interface DayWeather {
  icon: WeatherIcon;
  label: string;
}

export const STORM_INCOMING_DAYS = 3;

const STORM_DAY_LABELS = ['Heavy storm', 'Peak storm', 'Storm'];

export function getDayWeather(status: CycleStatus): DayWeather {
  if (status.kind === 'late') return { icon: 'cloud', label: 'Overcast' };

  if (status.kind === 'period') {
    const { dayOfPeriod } = status;
    if (dayOfPeriod <= STORM_DAY_LABELS.length) {
      return { icon: 'cloud-lightning', label: STORM_DAY_LABELS[dayOfPeriod - 1] };
    }
    return { icon: 'cloud-drizzle', label: dayOfPeriod === 4 ? 'Clearing' : 'Last drops' };
  }

  switch (status.phase) {
    case 'follicular':
      return status.stage === 'early' ? { icon: 'sunrise', label: 'Rising' } : { icon: 'sun', label: 'Bright' };
    case 'ovulation':
      return { icon: 'sun', label: 'Full sun' };
    default:
      return status.stage === 'late' || status.daysUntilExpectedPeriod <= STORM_INCOMING_DAYS
        ? { icon: 'cloud-lightning', label: 'Storm incoming' }
        : { icon: 'cloud-sun', label: 'Steady' };
  }
}
