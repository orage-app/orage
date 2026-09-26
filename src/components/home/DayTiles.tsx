import { StyleSheet, Text, View } from 'react-native';
import { DayWeather } from '../../domain/weather';
import { colors, radii, sizes, spacing, typography } from '../../theme';
import Icon from '../Icon';

export interface DayForecast {
  date: string;
  label: string; // "Today", "Tomorrow", "Thursday"
  weather: DayWeather;
}

// Home's next days as side-by-side tiles: icon, day, how it feels.
export default function DayTiles({ days }: { days: DayForecast[] }) {
  return (
    <View style={styles.card}>
      {days.map((day, i) => (
        <View
          key={day.date}
          style={[styles.tile, i > 0 && styles.tileDivider]}
          accessible
          accessibilityLabel={`${day.label}, ${day.weather.label}`}
        >
          <Icon name={day.weather.icon} size={sizes.iconLg} />
          <View style={styles.text}>
            <Text style={typography.body} numberOfLines={1}>
              {day.label}
            </Text>
            <Text style={[typography.body, styles.feeling]} numberOfLines={2}>
              {day.weather.label}
            </Text>
          </View>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { flexDirection: 'row', backgroundColor: colors.surface, borderRadius: radii.card, overflow: 'hidden' },
  tile: { flex: 1, alignItems: 'center', gap: spacing.md, paddingVertical: spacing.lg, paddingHorizontal: spacing.xs },
  tileDivider: { borderLeftWidth: sizes.hairline, borderLeftColor: colors.divider },
  text: { alignItems: 'center', gap: spacing.xs / 2 },
  feeling: { color: colors.textSecondary, textAlign: 'center' },
});
