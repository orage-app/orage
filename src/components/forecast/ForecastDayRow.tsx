import { memo, useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { formatWeekdayDay } from '../../domain/dateMath';
import { ForecastDay } from '../../domain/forecast';
import { colors, maxFontScale, sizes, spacing, typography } from '../../theme';
import Icon from '../Icon';
import { AccentDot, cardStyles, PressableScale } from '../ui';
import { cycleDayLabel, dayA11yLabel, JournalLink } from './labels';

interface ForecastDayRowProps {
  day: ForecastDay;
  link: JournalLink;
  onTint?: boolean; // on a tinted card: the icon and cycle day in the darker grey
  onPress: (date: string) => void; // keep it stable: rows only redraw when their day changes
}

// [Sat 26] [• , notebook, or a small storm on a day the storm may come] [icon] [Day 12] ……… [Storm incoming].
// Fixed columns, so every row lines up.
// The phase isn't repeated here: the group header above names it.
function ForecastDayRow({ day, link, onTint, onPress }: ForecastDayRowProps) {
  // The hand-drawn SVG icon is the row's heaviest part: it's drawn a frame after the text, so a
  // fast scroll always shows rows (dates and words), their icons filling in just after.
  const [iconShown, setIconShown] = useState(false);
  useEffect(() => {
    const frame = requestAnimationFrame(() => setIconShown(true));
    return () => cancelAnimationFrame(frame);
  }, []);
  // The weather icon and the cycle day share one quiet grey, darker on a tinted card.
  const quietColor = onTint ? colors.textSecondary : colors.textTertiary;
  const content = (
    <>
      <Text style={[typography.body, styles.date]}>{formatWeekdayDay(day.date)}</Text>
      <View style={styles.mark}>
        {day.isToday ? (
          <AccentDot size={sizes.todayDot} />
        ) : link.hasPage ? (
          <Icon name="notebook" size={sizes.iconSm - spacing.xs} color={colors.iconMuted} />
        ) : (
          day.stormPossible && <Icon name="cloud-lightning" size={sizes.iconSm - spacing.xs} color={colors.iconMuted} />
        )}
      </View>
      <View style={styles.icon}>
        {iconShown && <Icon name={day.weather.icon} color={quietColor} />}
      </View>
      <Text style={[typography.label, { color: quietColor }]} maxFontSizeMultiplier={maxFontScale.pill}>
        {cycleDayLabel(day)}
      </Text>
      <Text style={[typography.body, styles.label]} numberOfLines={1}>
        {day.weather.label}
      </Text>
    </>
  );

  if (!link.canOpen) {
    return (
      <View style={[cardStyles.row, styles.row]} accessible accessibilityLabel={dayA11yLabel(day)}>
        {content}
      </View>
    );
  }
  return (
    <PressableScale
      style={[cardStyles.row, styles.row]}
      onPress={() => onPress(day.date)}
      accessibilityRole="button"
      accessibilityLabel={dayA11yLabel(day)}
      accessibilityHint={link.label}
    >
      {content}
    </PressableScale>
  );
}

// Days are rebuilt whenever the list grows, so compare what the row shows, not the objects.
export default memo(
  ForecastDayRow,
  (a, b) =>
    a.day.date === b.day.date &&
    a.day.isToday === b.day.isToday &&
    a.day.stormPossible === b.day.stormPossible &&
    a.day.cycleDay === b.day.cycleDay &&
    a.day.weather.icon === b.day.weather.icon &&
    a.day.weather.label === b.day.weather.label &&
    a.link.canOpen === b.link.canOpen &&
    a.link.hasPage === b.link.hasPage &&
    a.onTint === b.onTint &&
    a.onPress === b.onPress
);

const styles = StyleSheet.create({
  row: { gap: 0 },
  date: { width: sizes.forecastDateColumn },
  mark: { width: sizes.forecastMarkColumn, alignItems: 'center' },
  icon: { width: sizes.iconLg + spacing.xl, alignItems: 'center' },
  label: { flex: 1, textAlign: 'right', color: colors.textSecondary },
});
