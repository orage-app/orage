import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import {
  addDays,
  formatLongDate,
  MONTH_NAMES,
  monthFromIndex,
  monthIndex,
  monthOf,
  parseISODate,
} from '../../domain/dateMath';
import { DateBounds } from '../../domain/settings';
import { isInBounds } from '../../domain/stormLog';
import { colors, maxFontScale, radii, sizes, spacing, typography } from '../../theme';
import Icon from '../Icon';
import { PressableScale } from '../ui';

interface StormCalendarProps {
  bounds: DateBounds; // only these days can be picked
  todayISO: string;
  allows?: (dateISO: string) => boolean; // a further filter inside the bounds (e.g. days not in a storm)
  value?: string; // the picked day
  // Storm screen: the storm drawn as a band over its days, its start and end picked, and other
  // storms' days tinted.
  band?: { start: string; end: string };
  picked?: string[];
  marked?: (dateISO: string) => boolean;
  onChange: (dateISO: string) => void;
}

const WEEKDAY_INITIALS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];

// A month spans 4 to 6 weeks; the grid always shows 6, filled with the neighbouring months' days
// (lighter), so the calendar keeps one height and its arrows stay under the thumb.
const WEEK_ROWS = 6;

function monthRows(year: number, month: number): string[][] {
  const first = `${year}-${String(month).padStart(2, '0')}-01`;
  const monday = addDays(first, -((parseISODate(first).getUTCDay() + 6) % 7));
  return Array.from({ length: WEEK_ROWS }, (_, w) => Array.from({ length: 7 }, (_, d) => addDays(monday, w * 7 + d)));
}

// The Orage month calendar for picking storm days: a single day (onboarding, Settings) or a storm's
// start and end (the storm screen, with its band). Only the days the storm rules allow are
// tappable. Opens on the picked day's month; the arrows stop at the months the bounds reach.
export default function StormCalendar({
  bounds,
  todayISO,
  allows,
  value,
  band,
  picked,
  marked,
  onChange,
}: StormCalendarProps) {
  const [shown, setShown] = useState(() => monthIndex(monthOf(value ?? picked?.[0] ?? bounds.max)));
  const { year, month } = monthFromIndex(shown);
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
          <Text
            key={i}
            style={[typography.caption, styles.cell, styles.weekday]}
            maxFontSizeMultiplier={maxFontScale.pill}
          >
            {initial}
          </Text>
        ))}
      </View>

      {monthRows(year, month).map((week, w) => (
        <View key={w} style={styles.week}>
          {week.map((dateISO, d) => {
            const outside = monthOf(dateISO).month !== month;
            const allowed = isInBounds(dateISO, bounds) && (!allows || allows(dateISO));
            const selected = dateISO === value || !!picked?.includes(dateISO);
            const isToday = dateISO === todayISO;
            const inBand = !!band && dateISO >= band.start && dateISO <= band.end;
            const otherStorm = !inBand && !!marked?.(dateISO);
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
                {inBand && (
                  <View
                    style={[
                      styles.band,
                      dateISO === band.start && styles.bandStart,
                      dateISO === band.end && styles.bandEnd,
                      outside && styles.outside,
                    ]}
                  />
                )}
                <View
                  style={[
                    styles.day,
                    otherStorm && styles.dayOtherStorm,
                    selected && styles.daySelected,
                    outside && !selected && styles.outside,
                  ]}
                >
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
  dayOtherStorm: { backgroundColor: colors.phaseTint.menstrual },
  // Behind the days, edge to edge so a storm's days join into one band, rounded at its ends.
  band: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 0,
    height: sizes.calendarDay,
    backgroundColor: colors.phaseTint.menstrual,
  },
  bandStart: {
    left: '50%',
    marginLeft: -sizes.calendarDay / 2,
    borderTopLeftRadius: radii.pill,
    borderBottomLeftRadius: radii.pill,
  },
  bandEnd: {
    right: '50%',
    marginRight: -sizes.calendarDay / 2,
    borderTopRightRadius: radii.pill,
    borderBottomRightRadius: radii.pill,
  },
  daySelectedText: { color: colors.surfaceSolid, fontFamily: typography.bodyStrong.fontFamily },
  dayDisabled: { color: colors.textTertiary },
  // A neighbouring month's day: lighter, unless picked (the grid never moves, so the pick shows
  // where it was tapped).
  outside: { opacity: 0.45 },
  todayText: { fontFamily: typography.bodyStrong.fontFamily },
  todayDot: { width: sizes.todayDot, height: sizes.todayDot, borderRadius: radii.pill, marginTop: spacing.xs / 2 },
  todayDotShown: { backgroundColor: colors.accent },
});
