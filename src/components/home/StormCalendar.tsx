import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { formatLongDate, getMonthWeeks, MONTH_NAMES } from '../../domain/dateMath';
import { DateBounds } from '../../domain/settings';
import { isInBounds } from '../../domain/stormLog';
import { colors, maxFontScale, radii, sizes, spacing, typography } from '../../theme';
import Icon from '../Icon';
import { PressableScale } from '../ui';

interface StormCalendarProps {
  bounds: DateBounds; // only these days can be picked
  todayISO: string;
  value: string;
  onChange: (dateISO: string) => void;
}

interface MonthKey {
  year: number;
  month: number; // 1-12
}

const WEEKDAY_INITIALS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];

function monthOf(dateISO: string): MonthKey {
  const [year, month] = dateISO.split('-').map(Number);
  return { year, month };
}

function monthIndex({ year, month }: MonthKey): number {
  return year * 12 + month - 1;
}

function fromIndex(index: number): MonthKey {
  return { year: Math.floor(index / 12), month: (index % 12) + 1 };
}

// "Other date…" in the Update sheet: a month of days, the ones the storm rules allow tappable.
// Opens on the picked day's month; the arrows stop at the months the bounds reach.
export default function StormCalendar({ bounds, todayISO, value, onChange }: StormCalendarProps) {
  const [shown, setShown] = useState(() => monthIndex(monthOf(value)));
  const { year, month } = fromIndex(shown);
  const canGoBack = !bounds.min || shown > monthIndex(monthOf(bounds.min));
  const canGoForward = shown < monthIndex(monthOf(bounds.max));

  const go = (delta: -1 | 1) => {
    setShown((index) => index + delta);
  };

  return (
    <View style={styles.card}>
      <View style={styles.header}>
        <PressableScale
          style={styles.arrow}
          disabled={!canGoBack}
          onPress={() => go(-1)}
          accessibilityRole="button"
          accessibilityLabel="Previous month"
        >
          {canGoBack && <Icon name="chevron-left" size={sizes.iconSm} color={colors.textSecondary} />}
        </PressableScale>
        <Text style={typography.bodyStrong}>
          {MONTH_NAMES[month - 1]} {year}
        </Text>
        <PressableScale
          style={styles.arrow}
          disabled={!canGoForward}
          onPress={() => go(1)}
          accessibilityRole="button"
          accessibilityLabel="Next month"
        >
          {canGoForward && <Icon name="chevron-right" size={sizes.iconSm} color={colors.textSecondary} />}
        </PressableScale>
      </View>

      <View style={styles.week}>
        {WEEKDAY_INITIALS.map((initial, i) => (
          <Text key={i} style={[typography.caption, styles.cell, styles.weekday]} maxFontSizeMultiplier={maxFontScale.pill}>
            {initial}
          </Text>
        ))}
      </View>

      {getMonthWeeks(year, month).map((week, w) => (
        <View key={w} style={styles.week}>
          {week.map((dateISO, d) => {
            if (!dateISO) return <View key={d} style={styles.cell} />;
            const allowed = isInBounds(dateISO, bounds);
            const selected = dateISO === value;
            const isToday = dateISO === todayISO;
            return (
              <PressableScale
                key={d}
                style={styles.cell}
                disabled={!allowed}
                onPress={() => onChange(dateISO)}
                accessibilityRole="button"
                accessibilityLabel={formatLongDate(dateISO)}
                accessibilityState={{ selected, disabled: !allowed }}
              >
                <View style={[styles.day, selected && styles.daySelected]}>
                  <Text
                    style={[
                      typography.body,
                      isToday && styles.todayText,
                      !allowed && styles.dayDisabled,
                      selected && styles.daySelectedText,
                    ]}
                    maxFontSizeMultiplier={maxFontScale.pill}
                  >
                    {Number(dateISO.slice(8))}
                  </Text>
                </View>
                <View style={[styles.todayDot, isToday && !selected && styles.todayDotShown]} />
              </PressableScale>
            );
          })}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: spacing.xs,
    padding: spacing.md,
    borderRadius: radii.card,
    backgroundColor: colors.surface,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.xs,
  },
  arrow: { width: sizes.calendarDay, height: sizes.calendarDay, alignItems: 'center', justifyContent: 'center' },
  week: { flexDirection: 'row' },
  cell: { flex: 1, alignItems: 'center' },
  weekday: { textAlign: 'center', paddingVertical: spacing.xs },
  day: {
    width: sizes.calendarDay,
    height: sizes.calendarDay,
    borderRadius: radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  daySelected: { backgroundColor: colors.textPrimary },
  daySelectedText: { color: colors.surfaceSolid, fontFamily: typography.bodyStrong.fontFamily },
  dayDisabled: { color: colors.textTertiary },
  todayText: { fontFamily: typography.bodyStrong.fontFamily },
  todayDot: { width: sizes.todayDot, height: sizes.todayDot, borderRadius: radii.pill, marginTop: spacing.xs / 2 },
  todayDotShown: { backgroundColor: colors.accent },
});
