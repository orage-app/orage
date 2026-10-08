import { Image } from 'expo-image';
import type { WeatherIcon as WeatherIconName } from '../domain/weather';
import { colors, sizes } from '../theme';

// Rendered by scripts/build-icons.mjs (npm run icons) from the same glyphs as <Icon>.
const SOURCES: Record<WeatherIconName, number> = {
  'cloud-lightning': require('../../assets/weather-icons/cloud-lightning.png'),
  'cloud-rain': require('../../assets/weather-icons/cloud-rain.png'),
  'cloud-drizzle': require('../../assets/weather-icons/cloud-drizzle.png'),
  sunrise: require('../../assets/weather-icons/sunrise.png'),
  sun: require('../../assets/weather-icons/sun.png'),
  'cloud-sun': require('../../assets/weather-icons/cloud-sun.png'),
  cloud: require('../../assets/weather-icons/cloud.png'),
  'cloud-moon': require('../../assets/weather-icons/cloud-moon.png'),
  wind: require('../../assets/weather-icons/wind.png'),
};

interface WeatherIconProps {
  name: WeatherIconName;
  size?: number;
  color?: string;
}

// A weather icon as an image, for the Forecast's rows and calendar cells: a hand-drawn SVG per
// day was too heavy to mount while scrolling (the list went blank). The PNGs are 4x the largest
// size used, so they're only ever scaled down; the row draws at once and the icon fills in.
export default function WeatherIcon({ name, size = sizes.iconMd, color = colors.icon }: WeatherIconProps) {
  return <Image source={SOURCES[name]} style={{ width: size, height: size }} tintColor={color} contentFit="contain" />;
}
