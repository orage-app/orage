import { memo, useEffect, useImperativeHandle, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { formatLongDate, getMonthWeeks, monthBounds, monthIndex, MonthKey, monthOf, shiftMonth } from '../../domain/dateMath';
import { ForecastDay, ForecastPhase } from '../../domain/forecast';
import { isWrittenPage } from '../../domain/journal';
import { colors, maxFontScale, radii, sizes, spacing, typography } from '../../theme';
import Icon from '../Icon';
import { AccentDot, Badge, Card, Divider, Row } from '../ui';
import { ForecastViewProps, useForecastRange } from './forecastView';
import { cycleDayLabel, dayA11yLabel, journalLink, JournalLink, phaseName, seasonName, stormLink } from './labels';
import MonthSwitcher from './MonthSwitcher';
import { isHighlightSeason } from './seasonTint';

const WEEKDAY_INITIALS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];

// The band a day sits on: its season's (winter, summer), the paler one of a day the storm may
// come on, or none.
type Band = ForecastPhase | 'possible' | null;
function bandOf(day: ForecastDay | undefined): Band {
  if (!day) return null;
  if (isHighlightSeason(day.phase)) return day.phase;
  return day.stormPossible ? 'possible' : null;
}
const LEGEND: ForecastPhase[] = ['menstrual', 'follicular', 'ovulation', 'luteal'];

// The Forecast as a month: each day's weather in a grid. Winter and summer days sit on a band in
// their season's colour; the other seasons only tint the day number (seasonTint.ts). Days the
// storm may come on (its forecast range) sit on a paler winter band.
// Tapping a day shows it in the card below; today is picked when the month holds it.
export default function ForecastCalendar(props: ForecastViewProps) {
  const { currentCycle, history, logsByDate, todayISO, earliest, latest, onOpenDay, onOpenStorm, onTodayVisibleChange, ref } =
    props;
  const insets = useSafeAreaInsets();
  const thisMonth = monthOf(todayISO);
  const [shown, setShown] = useState<MonthKey>(thisMonth);
  const [selected, setSelected] = useState(todayISO);
  const isThisMonth = monthIndex(shown) === monthIndex(thisMonth);

  const { firstISO, lastISO } = monthBounds(shown);
  const groups = useForecastRange(props, firstISO, lastISO);
  const days = useMemo(() => new Map(groups.flatMap((g) => g.days).map((day) => [day.date, day])), [groups]);
  const weeks = useMemo(() => getMonthWeeks(shown.year, shown.month), [shown]);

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
              const day = dateISO ? days.get(dateISO) : undefined;
              if (!day) return <View key={d} style={styles.cell} />;
              // The band runs across the week: rounded where its phase starts or ends.
              const before = d > 0 && week[d - 1] ? days.get(week[d - 1] as string) : undefined;
              const after = d < 6 && week[d + 1] ? days.get(week[d + 1] as string) : undefined;
              return (
                <CalendarDay
                  key={d}
                  day={day}
                  startsBand={bandOf(before) !== bandOf(day)}
                  endsBand={bandOf(after) !== bandOf(day)}
                  selected={day.date === selected}
                  written={isWrittenPage(logsByDate[day.date])}
                  onPress={setSelected}
                />
              );
            })}
          </View>
        ))}

        {/* On the card's white, like the days: a band for winter and summer, a dot for the others,
            and the paler band of the days the storm may come on. */}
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
          <View style={styles.legendItem}>
            <View style={[styles.legendBand, { backgroundColor: colors.stormPossible }]} />
            <Text style={[typography.label, styles.legendText]} maxFontSizeMultiplier={maxFontScale.pill}>
              Storm possible
            </Text>
          </View>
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
  startsBand: boolean;
  endsBand: boolean;
  selected: boolean;
  written: boolean; // the day has a written journal page (not a rested one)
  onPress: (date: string) => void;
}

// Plain Pressable (no press animation): a month redraws ~30 of these at once.
// Keyed by grid position, so the cells (and their icons) persist across months: a switch updates
// them in place instead of remounting ~40 hand-drawn SVGs (which showed the icons popping back in
// for seconds on Android).
const CalendarDay = memo(function CalendarDay({ day, startsBand, endsBand, selected, written, onPress }: CalendarDayProps) {
  const tint = colors.phaseTint[day.phase];
  const highlight = isHighlightSeason(day.phase);
  const band = bandOf(day);
  return (
    <Pressable
      style={styles.cell}
      onPress={() => onPress(day.date)}
      accessibilityRole="button"
      accessibilityLabel={dayA11yLabel(day, written)}
      accessibilityState={{ selected }}
    >
      {/* Coloured shapes are mounted as they appear, keyed by their look, never recoloured:
          Android drops the rounding when a view goes from no background to a colour
          (react-native#52415), and some days came out square. */}
      {band && (
        <View
          key={`band-${band}-${startsBand}-${endsBand}`}
          style={[
            styles.band,
            { backgroundColor: highlight ? tint : colors.stormPossible },
            startsBand && styles.bandStart,
            endsBand && styles.bandEnd,
          ]}
        />
      )}
      <View style={styles.day}>
        {selected && <View style={styles.ring} />}
        <View style={styles.number}>
          {!highlight && <View key={day.phase} style={[styles.numberFill, { backgroundColor: tint }]} />}
          <Text
            style={[typography.label, styles.dayNumber, day.isToday && styles.todayNumber]}
            maxFontSizeMultiplier={maxFontScale.pill}
          >
            {Number(day.date.slice(8))}
          </Text>
        </View>
        <Icon name={day.weather.icon} size={sizes.iconSm} color={colors.textSecondary} />
      </View>
      {/* Today's dot, and the journal's teal one beside it when the day has a written page. */}
      <View style={styles.marks}>
        {day.isToday && <AccentDot size={sizes.todayDot} />}
        {written && <View style={styles.journalDot} />}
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
        {day.stormPossible && <Text style={[typography.label, styles.dayPhase]}>Your storm may come on this day.</Text>}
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
  grid: { paddingHorizontal: spacing.sm, paddingVertical: spacing.md, gap: spacing.xs },
  week: { flexDirection: 'row' },
  weekday: { flex: 1, textAlign: 'center', paddingBottom: spacing.xs },
  cell: { flex: 1, height: sizes.forecastCalendarDay, alignItems: 'center', justifyContent: 'center' },
  // Behind the day, edge to edge so neighbouring days of a phase join into one band. It reaches a
  // hairline into the next day: cells have fractional widths, and two edges meeting on a half pixel
  // showed a light seam inside the band (the tints are opaque, so the overlap doesn't show).
  band: { position: 'absolute', left: 0, right: -sizes.hairline, top: spacing.xs, bottom: spacing.xs },
  bandStart: { borderTopLeftRadius: radii.pill, borderBottomLeftRadius: radii.pill, left: spacing.xs / 2 },
  bandEnd: { borderTopRightRadius: radii.pill, borderBottomRightRadius: radii.pill, right: spacing.xs / 2 },
  day: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs / 2,
    // The cell's full width and the band's height, so the picked day's ring fills its box.
    width: '100%',
    height: sizes.forecastCalendarDay - spacing.xs * 2,
  },
  // The picked day's ring, filling the day's box.
  ring: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    borderRadius: radii.pill,
    borderWidth: sizes.sketchStroke,
    borderColor: colors.textPrimary,
  },
  // The tinted pill behind a quiet season's number; clear for winter and summer, which have the band.
  number: { minWidth: sizes.iconMd, alignItems: 'center', paddingHorizontal: spacing.xs },
  numberFill: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, borderRadius: radii.pill },
  dayNumber: { color: colors.textPrimary },
  todayNumber: { fontFamily: typography.bodyStrong.fontFamily },
  // Just under the ring, in the gap between weeks, so it doesn't sit on the ring's edge.
  marks: {
    position: 'absolute',
    bottom: -(spacing.xs + spacing.xs / 2),
    height: sizes.todayDot,
    flexDirection: 'row',
    gap: spacing.xs / 2,
  },
  // A written journal page, in the journal's colour.
  journalDot: { width: sizes.todayDot, height: sizes.todayDot, borderRadius: radii.pill, backgroundColor: colors.handAccent },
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
