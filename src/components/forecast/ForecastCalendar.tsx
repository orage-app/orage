import { memo, useEffect, useImperativeHandle, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { formatLongDate, getMonthGrid, monthBounds, monthIndex, MonthKey, monthOf, shiftMonth } from '../../domain/dateMath';
import { ForecastDay, ForecastPhase } from '../../domain/forecast';
import { colors, maxFontScale, radii, sizes, spacing, typography } from '../../theme';
import Icon from '../Icon';
import WeatherIcon from '../WeatherIcon';
import { AccentDot, Badge, Card, Divider, Row } from '../ui';
import { ForecastViewProps, useForecastRange } from './forecastView';
import { cycleDayLabel, dayA11yLabel, journalLink, JournalLink, phaseName, seasonName, stormLink } from './labels';
import MonthSwitcher from './MonthSwitcher';
import { isHighlightSeason } from './seasonTint';

const WEEKDAY_INITIALS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
const LEGEND: ForecastPhase[] = ['menstrual', 'follicular', 'ovulation', 'luteal'];

// The Forecast as a month: each day's weather in a grid. Winter and summer days sit on a band in
// their season's colour; the other seasons only tint the day number (seasonTint.ts).
// Tapping a day shows it in the card below; today is picked when the month holds it.
export default function ForecastCalendar(props: ForecastViewProps) {
  const { currentCycle, history, logsByDate, todayISO, earliest, latest, onOpenDay, onOpenStorm, onTodayVisibleChange, ref } =
    props;
  const insets = useSafeAreaInsets();
  const thisMonth = monthOf(todayISO);
  const [shown, setShown] = useState<MonthKey>(thisMonth);
  const [selected, setSelected] = useState(todayISO);
  const isThisMonth = monthIndex(shown) === monthIndex(thisMonth);

  const weeks = useMemo(() => getMonthGrid(shown.year, shown.month), [shown]);
  const groups = useForecastRange(props, weeks[0][0], weeks[weeks.length - 1][6]);
  const days = useMemo(() => new Map(groups.flatMap((g) => g.days).map((day) => [day.date, day])), [groups]);

  const showMonth = (month: MonthKey) => {
    setShown(month);
    setSelected(monthIndex(month) === monthIndex(thisMonth) ? todayISO : monthBounds(month).firstISO);
  };
  useImperativeHandle(ref, () => ({ goToToday: () => showMonth(thisMonth) }));
  useEffect(() => onTodayVisibleChange(isThisMonth), [isThisMonth, onTodayVisibleChange]);

  const previous = shiftMonth(shown, -1);
  const next = shiftMonth(shown, 1);
  const selectedDay = days.get(selected);

  return (
    <ScrollView
      showsVerticalScrollIndicator={false}
      contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + sizes.screenBottomPadding }]}
    >
      <MonthSwitcher
        shown={shown}
        previous={monthIndex(previous) >= monthIndex(earliest) ? previous : undefined}
        next={monthIndex(next) <= monthIndex(latest) ? next : undefined}
        onChange={showMonth}
      />

      <Card style={styles.grid}>
        <View style={styles.week}>
          {WEEKDAY_INITIALS.map((initial, i) => (
            <Text key={i} style={[typography.caption, styles.weekday]} maxFontSizeMultiplier={maxFontScale.pill}>
              {initial}
            </Text>
          ))}
        </View>
        {weeks.map((week, w) => (
          <View key={w} style={styles.week}>
            {week.map((dateISO, d) => {
              const day = days.get(dateISO);
              if (!day) return <View key={dateISO} style={styles.cell} />;
              // The band runs across the week: rounded where its phase starts or ends.
              const before = d > 0 ? days.get(week[d - 1]) : undefined;
              const after = d < 6 ? days.get(week[d + 1]) : undefined;
              return (
                <CalendarDay
                  key={dateISO}
                  day={day}
                  outside={monthOf(dateISO).month !== shown.month}
                  startsBand={before?.phase !== day.phase}
                  endsBand={after?.phase !== day.phase}
                  selected={day.date === selected}
                  onPress={setSelected}
                />
              );
            })}
          </View>
        ))}

        {/* On the card's white, like the days: a band for winter and summer, a dot for the others. */}
        <View style={styles.legend}>
          {LEGEND.map((phase) => (
            <View key={phase} style={styles.legendItem}>
              <View
                style={[
                  isHighlightSeason(phase) ? styles.legendBand : styles.legendDot,
                  { backgroundColor: colors.phaseTint[phase] },
                ]}
              />
              <Text style={[typography.label, styles.legendText]} maxFontSizeMultiplier={maxFontScale.pill}>
                {seasonName(phase)}
              </Text>
            </View>
          ))}
        </View>
      </Card>

      {selectedDay && (
        <DayCard
          day={selectedDay}
          link={journalLink(selectedDay.date, todayISO, logsByDate)}
          onOpen={() => onOpenDay(selectedDay.date)}
          storm={stormLink(selectedDay.date, todayISO, currentCycle, history)}
          onOpenStorm={onOpenStorm}
        />
      )}
    </ScrollView>
  );
}

interface CalendarDayProps {
  day: ForecastDay;
  outside: boolean; // a neighbouring month's day, filling the 6 weeks: lighter
  startsBand: boolean;
  endsBand: boolean;
  selected: boolean;
  onPress: (date: string) => void;
}

// Plain Pressable (no press animation): a month redraws ~30 of these at once.
const CalendarDay = memo(function CalendarDay({ day, outside, startsBand, endsBand, selected, onPress }: CalendarDayProps) {
  const tint = colors.phaseTint[day.phase];
  const highlight = isHighlightSeason(day.phase);
  return (
    <Pressable
      style={styles.cell}
      onPress={() => onPress(day.date)}
      accessibilityRole="button"
      accessibilityLabel={dayA11yLabel(day)}
      accessibilityState={{ selected }}
    >
      {highlight && (
        <View
          style={[
            styles.band,
            { backgroundColor: tint },
            startsBand && styles.bandStart,
            endsBand && styles.bandEnd,
            outside && styles.outside,
          ]}
        />
      )}
      <View style={[styles.day, selected && styles.daySelected]}>
        <View style={[styles.dayContent, outside && !selected && styles.outside]}>
          <View>
            {/* A fixed circle, always painted (clear on a band) and never flattened: Android drew some
                of these square once a month switch gave them a colour. */}
            <View collapsable={false} style={[styles.number, { backgroundColor: highlight ? 'transparent' : tint }]}>
              <Text
                style={[typography.label, styles.dayNumber, day.isToday && styles.todayNumber]}
                maxFontSizeMultiplier={maxFontScale.pill}
              >
                {Number(day.date.slice(8))}
              </Text>
            </View>
            {day.isToday && (
              <View style={styles.todayMark}>
                <AccentDot size={sizes.todayDot} />
              </View>
            )}
          </View>
          <WeatherIcon name={day.weather.icon} size={sizes.iconSm} color={colors.textSecondary} />
        </View>
      </View>
    </Pressable>
  );
});

interface DayCardProps {
  day: ForecastDay;
  link: JournalLink;
  onOpen: () => void;
  storm: number | null;
  onOpenStorm: (index: number) => void;
}

// The picked day: its weather, its season and cycle day, its journal page when there is one, and
// its storm when it's inside a logged one.
function DayCard({ day, link, onOpen, storm, onOpenStorm }: DayCardProps) {
  return (
    <Card>
      <View style={styles.dayCard}>
        <View style={styles.dayCardTitle}>
          <Text style={typography.bodyStrong}>{formatLongDate(day.date)}</Text>
          {day.isToday && <Badge label="Today" />}
        </View>
        <View style={styles.dayWeather}>
          <Icon name={day.weather.icon} size={sizes.iconLg} />
          <Text style={typography.cardTitle}>{day.weather.label}</Text>
        </View>
        <Text style={[typography.label, styles.dayPhase]}>
          {phaseName(day.phase)} · {cycleDayLabel(day)}
        </Text>
      </View>
      {link.canOpen && <Divider />}
      {link.canOpen && <Row icon="notebook" label={link.label} onPress={onOpen} />}
      {storm !== null && <Divider />}
      {storm !== null && <Row icon="cloud-lightning" label="See this storm" onPress={() => onOpenStorm(storm)} />}
    </Card>
  );
}

const styles = StyleSheet.create({
  content: { gap: spacing.xl, paddingHorizontal: sizes.screenGutter },
  grid: { paddingHorizontal: spacing.sm, paddingVertical: spacing.md, gap: spacing.xs / 2 },
  week: { flexDirection: 'row' },
  weekday: { flex: 1, textAlign: 'center', paddingBottom: spacing.xs },
  cell: { flex: 1, height: sizes.forecastCalendarDay, alignItems: 'center', justifyContent: 'center' },
  // Behind the day, edge to edge so neighbouring days of a phase join into one band.
  band: { position: 'absolute', left: 0, right: 0, top: spacing.xs / 2, bottom: spacing.xs / 2 },
  bandStart: { borderTopLeftRadius: radii.pill, borderBottomLeftRadius: radii.pill, left: spacing.xs / 2 },
  bandEnd: { borderTopRightRadius: radii.pill, borderBottomRightRadius: radii.pill, right: spacing.xs / 2 },
  day: {
    alignItems: 'center',
    justifyContent: 'center',
    // The cell's full width and the band's height, so the picked day's ring fills its box.
    width: '100%',
    height: sizes.forecastCalendarDay - spacing.xs,
    borderRadius: radii.pill,
    borderWidth: sizes.sketchStroke,
    borderColor: 'transparent',
  },
  daySelected: { borderColor: colors.textPrimary },
  dayContent: { alignItems: 'center', gap: spacing.xs / 4 },
  // A neighbouring month's day, like the storm calendar's.
  outside: { opacity: 0.45 },
  // The tinted pill behind a quiet season's number; clear for winter and summer, which have the band.
  number: {
    width: sizes.forecastCalendarNumber,
    height: sizes.forecastCalendarNumber,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: sizes.forecastCalendarNumber / 2,
  },
  dayNumber: { color: colors.textPrimary },
  todayNumber: { fontFamily: typography.bodyStrong.fontFamily },
  // On the number circle's top right corner, like a badge, so it takes no height of its own.
  todayMark: { position: 'absolute', top: -spacing.xs / 2, right: -spacing.xs, height: sizes.todayDot },
  legend: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: spacing.lg,
    paddingTop: spacing.md,
    paddingBottom: spacing.xs,
  },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  legendBand: { width: spacing.xl, height: spacing.md, borderRadius: radii.pill },
  legendDot: { width: spacing.md, height: spacing.md, borderRadius: radii.pill },
  legendText: { color: colors.textSecondary },
  dayCard: { padding: spacing.lg, gap: spacing.sm },
  dayCardTitle: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  dayWeather: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  dayPhase: { color: colors.textTertiary },
});
