import { StyleSheet, Text, View } from 'react-native';
import { formatWeekdayDay } from '../../domain/dateMath';
import { ForecastDay } from '../../domain/forecast';
import { getPhaseLabel } from '../../domain/phaseContent';
import { colors, sizes, spacing, typography } from '../../theme';
import Icon from '../Icon';
import { AccentDot, cardStyles, PressableScale } from '../ui';

interface ForecastDayRowProps {
  day: ForecastDay;
  hasPage: boolean; // a journal page was written or let rest that day
  canOpen: boolean; // today, or a past day with a page
  onPress: () => void;
}

// [Sun 1 •] [Menstrual] [icon] [Heavy storm]. Today and days with a page open the journal.
export default function ForecastDayRow({ day, hasPage, canOpen, onPress }: ForecastDayRowProps) {
  const content = (
    <>
      <View style={styles.dayCell}>
        <Text style={typography.body}>{formatWeekdayDay(day.date)}</Text>
        {day.isToday && <AccentDot size={sizes.todayDot} />}
        {hasPage && !day.isToday && <Icon name="notebook" size={sizes.iconSm - spacing.xs} color={colors.iconMuted} />}
      </View>
      <Text style={[typography.body, styles.phaseCell]} numberOfLines={1}>
        {getPhaseLabel(day.phase)}
      </Text>
      <View style={styles.iconCell}>
        <Icon name={day.weather.icon} />
      </View>
      <Text style={[typography.body, styles.labelCell]} numberOfLines={1}>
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
  // Fixed columns keep the icons aligned; the weather word takes the rest, right-aligned.
  row: { gap: spacing.xs },
  dayCell: { width: sizes.forecastDayColumn, flexDirection: 'row', alignItems: 'center', gap: spacing.xs + spacing.xs / 2 },
  phaseCell: { width: sizes.forecastPhaseColumn, color: colors.textTertiary },
  iconCell: { width: sizes.iconLg + spacing.sm, alignItems: 'center' },
  labelCell: { flex: 1, textAlign: 'right', color: colors.textSecondary },
});
