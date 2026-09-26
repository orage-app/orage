import { StyleSheet, Text, View } from 'react-native';
import { formatWeekdayDay } from '../../domain/dateMath';
import { ForecastDay } from '../../domain/forecast';
import { colors, sizes, spacing, typography } from '../../theme';
import Icon from '../Icon';
import { AccentDot, cardStyles, PressableScale } from '../ui';

interface ForecastDayRowProps {
  day: ForecastDay;
  hasPage: boolean; // a journal page was written or let rest that day
  canOpen: boolean; // today, or a past day with a page
  onPress: () => void;
}

// [Sat 26] [• or notebook] [icon] ……… [Storm incoming]. Fixed columns, so every row lines up.
// The phase isn't repeated here: the group header above names it.
export default function ForecastDayRow({ day, hasPage, canOpen, onPress }: ForecastDayRowProps) {
  const content = (
    <>
      <Text style={[typography.body, styles.date]}>{formatWeekdayDay(day.date)}</Text>
      <View style={styles.mark}>
        {day.isToday ? (
          <AccentDot size={sizes.todayDot} />
        ) : (
          hasPage && <Icon name="notebook" size={sizes.iconSm - spacing.xs} color={colors.iconMuted} />
        )}
      </View>
      <View style={styles.icon}>
        <Icon name={day.weather.icon} />
      </View>
      <Text style={[typography.body, styles.label]} numberOfLines={1}>
        {day.weather.label}
      </Text>
    </>
  );

  if (!canOpen) return <View style={[cardStyles.row, styles.row]}>{content}</View>;
  return (
    <PressableScale
      style={[cardStyles.row, styles.row]}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${formatWeekdayDay(day.date)}, ${day.weather.label}${day.isToday ? ', today' : ''}`}
      accessibilityHint="Opens the journal page"
    >
      {content}
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  row: { gap: 0 },
  date: { width: sizes.forecastDateColumn },
  mark: { width: sizes.forecastMarkColumn, alignItems: 'center' },
  icon: { width: sizes.iconLg + spacing.xl, alignItems: 'center' },
  label: { flex: 1, textAlign: 'right', color: colors.textSecondary },
});
