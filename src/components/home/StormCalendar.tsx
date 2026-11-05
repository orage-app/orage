import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import {
  formatLongDate,
  formatMonthYear,
  getMonthGrid,
  getWeekdayInitials,
  monthFromIndex,
  monthIndex,
  monthOf,
} from '../../domain/dateMath';
import { DateBounds } from '../../domain/settings';
import { isInBounds } from '../../domain/stormLog';
import { t } from '../../i18n';
import { colors, maxFontScale, opacities, radii, sizes, spacing, typography } from '../../theme';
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
          accessibilityLabel={t('calendar.previousMonth')}
        >
          {canGoBack && <Icon name="chevron-left" size={sizes.iconSm} color={colors.textSecondary} />}
        </PressableScale>
        <Text style={typography.bodyStrong}>
          {formatMonthYear(month, year)}
        </Text>
        <PressableScale
          style={styles.arrow}
          disabled={!canGoForward}
          onPress={() => go(1)}
          accessibilityRole="button"
          accessibilityLabel={t('calendar.nextMonth')}
        >
          {canGoForward && <Icon name="chevron-right" size={sizes.iconSm} color={colors.textSecondary} />}
        </PressableScale>
      </View>

      <View style={styles.week}>
        {getWeekdayInitials().map((initial, i) => (
          <Text
            key={i}
            style={[typography.caption, styles.cell, styles.weekday]}
            maxFontSizeMultiplier={maxFontScale.pill}
          >
            {initial}
          </Text>
        ))}
      </View>

      {getMonthGrid(year, month).map((week, w) => (
        <View key={w} style={styles.week}>
          {week.map((dateISO, d) => {
            const outside = monthOf(dateISO).month !== month;
            const allowed = isInBounds(dateISO, bounds) && (!allows || allows(dateISO));
            const selected = dateISO === value || !!picked?.includes(dateISO);
            const isToday = dateISO === todayISO;
            const inBand = !!band && dateISO >= band.start && dateISO <= band.end;
            const otherStorm = !inBand && !!marked?.(dateISO);
            const isStart = inBand && dateISO === band.start;
            const isEnd = inBand && dateISO === band.end;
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
                {/* Coloured shapes are mounted as they appear, keyed by their look, never recoloured:
                    Android drops the rounding when a view goes from no background to a colour
                    (react-native#52415), and some days came out square. Like the Forecast
                    calendar: the picked day a white number on navy, today a navy ring. */}
                {inBand && (
                  <View
                    key={`band-${isStart}-${isEnd}`}
                    style={[styles.band, isStart && styles.bandStart, isEnd && styles.bandEnd, outside && styles.outside]}
                  />
                )}
                <View style={[styles.day, outside && !selected && styles.outside]}>
                  {otherStorm && <View style={[styles.dayFill, styles.dayOtherStorm]} />}
                  {selected && (
                    <View key={isToday ? 'inset' : 'full'} style={[styles.dayFill, styles.daySelected, isToday && styles.inset]} />
                  )}
                  {isToday && <View style={styles.ring} />}
                  <Text
                    style={[typography.body, !allowed && styles.dayDisabled, selected && styles.daySelectedText]}
                    maxFontSizeMultiplier={maxFontScale.pill}
                  >
                    {Number(dateISO.slice(8))}
                  </Text>
                </View>
              </PressableScale>
            );
          })}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  // Weeks 2pt apart, so a storm's band reads as one line per week.
  card: {
    gap: spacing.xs / 2,
    padding: spacing.md,
    borderRadius: radii.card,
    backgroundColor: colors.surface,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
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
  dayFill: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, borderRadius: sizes.calendarDay / 2 },
  daySelected: { backgroundColor: colors.handAccent },
  daySelectedText: { color: colors.surfaceSolid, fontFamily: typography.bodyStrong.fontFamily },
  // Today picked: the navy circle shrinks inside today's ring, so both show.
  inset: { top: spacing.xs, right: spacing.xs, bottom: spacing.xs, left: spacing.xs },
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
  dayDisabled: { color: colors.textTertiary },
  // A neighbouring month's day: lighter, unless picked (the grid never moves, so the pick shows
  // where it was tapped).
  outside: { opacity: opacities.outsideMonth },
  // Today: a navy ring filling the day's circle.
  ring: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    borderRadius: radii.pill,
    borderWidth: sizes.sketchStroke,
    borderColor: colors.handAccent,
  },
});
