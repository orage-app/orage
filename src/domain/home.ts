import { CycleStatus } from './cycleStatus';
import { addDays, formatRelativeDay } from './dateMath';
import { getDayStatus, NextStorm } from './forecast';
import { getStormBanner, getStormDayBanner } from './stormRange';
import { CurrentCycle, CycleRecord, CycleSettings } from './types';
import { t } from '../i18n';
import { DayWeather, getDayWeather, LIGHT_RAIN, WeatherIcon } from './weather';

// What Home's banner and strip say about today and the next days (HomeScreen; the story tests
// read the same).

export interface HomeBanner {
  message: string;
  icon: WeatherIcon;
}

// A storm day first, then a day marked light rain, then news of the next storm (or that it's
// late), else the plain question. An ordinary day takes the icon of today's painting.
export function getHomeBanner(status: CycleStatus, next: NextStorm, todayISO: string, lightRainToday: boolean): HomeBanner {
  if (status.kind === 'period') return { message: getStormDayBanner(status.overdue), icon: 'cloud-lightning' };
  if (lightRainToday) return { message: t('banner.lightRainToday'), icon: LIGHT_RAIN.icon };
  const stormNews = getStormBanner(next, todayISO);
  // The storm's day only; late, it never counts the days.
  if (stormNews) return { message: stormNews, icon: next.late ? 'cloud' : 'cloud-lightning' };
  return { message: t('banner.question'), icon: getDayWeather(status, todayISO).icon };
}

export const HOME_STRIP_DAYS = 3;

export interface DayForecast {
  date: string;
  label: string; // "Today", "Tomorrow", "Thursday"
  weather: DayWeather;
}

// Today (Home's own status, light rain included) and the next days as the Forecast shows them.
export function getHomeStrip(
  settings: CycleSettings,
  currentCycle: CurrentCycle,
  history: CycleRecord[],
  todayISO: string,
  todayStatus: CycleStatus,
  lightRainToday: boolean
): DayForecast[] {
  return Array.from({ length: HOME_STRIP_DAYS }, (_, i) => {
    const date = addDays(todayISO, i);
    const status = i === 0 ? todayStatus : getDayStatus(settings, currentCycle, history, date, todayISO).status;
    return { date, label: formatRelativeDay(date, todayISO), weather: getDayWeather(status, date, i === 0 && lightRainToday) };
  });
}
