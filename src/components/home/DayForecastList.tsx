import { StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn, FadeOut, LinearTransition } from 'react-native-reanimated';
import { DayWeather } from '../../domain/weather';
import { colors, durations, radii, sizes, spacing, typography } from '../../theme';
import Icon from '../Icon';
import { cardStyles, Divider } from '../ui';

export interface DayForecast {
  date: string;
  label: string; // "Today", "Tomorrow", "Thursday"
  weather: DayWeather;
}

// Home's upcoming days: [day] [icon] [how it feels]. Grows from 3 to 10 rows with a soft slide.
export default function DayForecastList({ days }: { days: DayForecast[] }) {
  return (
    <Animated.View style={styles.card} layout={LinearTransition.duration(durations.base)}>
      {days.map((day, i) => (
        <Animated.View
          key={day.date}
          entering={FadeIn.duration(durations.base).delay(Math.max(0, i - 3) * 30)}
          exiting={FadeOut.duration(durations.fast)}
        >
          {i > 0 && <Divider inset={false} />}
          <View style={cardStyles.row}>
            <Text style={[typography.body, styles.label]}>{day.label}</Text>
            <View style={styles.icon}>
              <Icon name={day.weather.icon} />
            </View>
            <Text style={[typography.body, styles.value]}>{day.weather.label}</Text>
          </View>
        </Animated.View>
      ))}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: colors.surface, borderRadius: radii.card, overflow: 'hidden' },
  label: { width: '40%' }, // puts the icon column at ~48% of the card, as in the mockup
  icon: { width: sizes.iconLg + spacing.xl, alignItems: 'center' },
  value: { flex: 1, textAlign: 'right', color: colors.textSecondary },
});
