import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { getEffectiveAverages } from '../domain/cycleStats';
import { daysBetween, formatMonthDay, formatWeekdayDay, MONTH_NAMES, parseISODate, toISODate } from '../domain/dateMath';
import { ForecastDay, getMonthForecast, getPassedCycles, PassedWindow, PhaseGroup } from '../domain/forecast';
import { canOpenJournal } from '../domain/journal';
import { getPhaseLabel } from '../domain/phaseContent';
import { WeatherIcon } from '../domain/weather';
import { RootStackParamList } from '../navigation/RootNavigator';
import { useCycleStore } from '../store/cycleStore';
import { useLogStore } from '../store/logStore';
import { colors, radii, sizes, spacing, typography } from '../theme';

const MONTHS_AHEAD = 3;
const MONTHS_BACK = 12;

// Placeholder glyphs until the Lucide icons land in the polish pass.
const WEATHER_GLYPHS: Record<WeatherIcon, string> = {
  'cloud-lightning': '⛈',
  'cloud-drizzle': '🌧',
  sunrise: '🌅',
  sun: '☀️',
  'cloud-sun': '⛅',
  cloud: '☁️',
};

type ForecastNavigation = NativeStackNavigationProp<RootStackParamList>;

interface MonthKey {
  year: number;
  month: number; // 1-12
}

function monthOf(dateISO: string): MonthKey {
  const date = parseISODate(dateISO);
  return { year: date.getUTCFullYear(), month: date.getUTCMonth() + 1 };
}

function shiftMonth({ year, month }: MonthKey, delta: number): MonthKey {
  const index = year * 12 + (month - 1) + delta;
  return { year: Math.floor(index / 12), month: (index % 12) + 1 };
}

function monthIndex({ year, month }: MonthKey): number {
  return year * 12 + month;
}

function groupLabel(group: PhaseGroup): string {
  const [first, last] = group.cycleDayRange;
  const days = first === last ? `Day ${first}` : `Days ${first}–${last}`;
  return `${getPhaseLabel(group.phase)} · ${days}${group.isEstimated ? ' · estimated' : ''}`;
}

export default function ForecastScreen() {
  const navigation = useNavigation<ForecastNavigation>();
  const insets = useSafeAreaInsets();
  const settings = useCycleStore((s) => s.settings);
  const currentCycle = useCycleStore((s) => s.currentCycle);
  const history = useCycleStore((s) => s.history);
  const logsByDate = useLogStore((s) => s.logsByDate);

  const todayISO = toISODate(new Date());
  const [shownMonth, setShownMonth] = useState<MonthKey>(() => monthOf(todayISO));
  const [passedTab, setPassedTab] = useState<'storms' | 'sunnyPeaks'>('storms');

  // RootNavigator only shows MainTabs once onboarding has set settings + a current cycle.
  if (!settings || !currentCycle) return null;

  const averages = getEffectiveAverages(history, currentCycle.periodStartDate, settings);
  const cycleDayNumber = daysBetween(currentCycle.periodStartDate, todayISO) + 1;
  const groups = getMonthForecast(settings, currentCycle, history, shownMonth.year, shownMonth.month, todayISO);
  const passed = getPassedCycles(settings, currentCycle, history);
  const passedRows = passed[passedTab];

  // Months before the first recorded cycle show cycles estimated from the averages.
  const firstRecordedMonth = monthOf(history[0]?.periodStartDate ?? currentCycle.periodStartDate);
  const backLimit = shiftMonth(monthOf(todayISO), -MONTHS_BACK);
  const earliestMonth = monthIndex(firstRecordedMonth) < monthIndex(backLimit) ? firstRecordedMonth : backLimit;
  const latestMonth = shiftMonth(monthOf(todayISO), MONTHS_AHEAD);
  const previousMonth = shiftMonth(shownMonth, -1);
  const nextMonth = shiftMonth(shownMonth, 1);
  const canGoBack = monthIndex(previousMonth) >= monthIndex(earliestMonth);
  const canGoForward = monthIndex(nextMonth) <= monthIndex(latestMonth);

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={[styles.content, { paddingTop: insets.top + spacing.sm }]}
    >
      <View style={styles.header}>
        <Text style={typography.title}>{averages.cycleLength}-Day Forecast</Text>
        <Text style={typography.label}>
          Cycle started {formatMonthDay(currentCycle.periodStartDate)} · Day {cycleDayNumber} of {averages.cycleLength}
        </Text>
      </View>

      <View style={styles.monthSwitcher}>
        <Pressable
          style={styles.monthArrow}
          disabled={!canGoBack}
          onPress={() => setShownMonth(previousMonth)}
        >
          <Text style={[typography.body, styles.secondaryText, !canGoBack && styles.hidden]}>
            ← {MONTH_NAMES[previousMonth.month - 1].slice(0, 3)}
          </Text>
        </Pressable>
        <View style={styles.monthCurrent}>
          <Text style={typography.bodyStrong}>
            {MONTH_NAMES[shownMonth.month - 1]} {shownMonth.year}
          </Text>
        </View>
        <Pressable
          style={[styles.monthArrow, styles.monthArrowRight]}
          disabled={!canGoForward}
          onPress={() => setShownMonth(nextMonth)}
        >
          <Text style={[typography.body, styles.secondaryText, !canGoForward && styles.hidden]}>
            {MONTH_NAMES[nextMonth.month - 1].slice(0, 3)} →
          </Text>
        </Pressable>
      </View>

      <Text style={typography.cardTitle}>{MONTH_NAMES[shownMonth.month - 1]}</Text>

      {groups.map((group) => (
        <View key={group.days[0].date} style={styles.group}>
          <Text style={typography.label}>{groupLabel(group)}</Text>
          <View style={styles.card}>
            {group.days.map((day, i) => (
              <DayRow
                key={day.date}
                day={day}
                isLast={i === group.days.length - 1}
                canOpen={canOpenJournal(day.date, todayISO, !!logsByDate[day.date])}
                onPress={() => navigation.navigate('Journal', { date: day.date })}
              />
            ))}
          </View>
        </View>
      ))}

      <View style={styles.group}>
        <View style={styles.passedHeader}>
          <Text style={typography.label}>Passed cycles</Text>
          <View style={styles.segmentTrack}>
            <Segment label="Storms" selected={passedTab === 'storms'} onPress={() => setPassedTab('storms')} />
            <Segment
              label="Sunny peaks"
              selected={passedTab === 'sunnyPeaks'}
              onPress={() => setPassedTab('sunnyPeaks')}
            />
          </View>
        </View>
        <View style={styles.card}>
          {passedRows.length === 0 ? (
            <View style={styles.row}>
              <Text style={[typography.body, styles.secondaryText]}>No passed cycles yet.</Text>
            </View>
          ) : (
            passedRows.map((window, i) => (
              <PassedRow
                key={window.startDate}
                window={window}
                icon={passedTab === 'storms' ? 'cloud-lightning' : 'sun'}
                isLast={i === passedRows.length - 1}
              />
            ))
          )}
        </View>
      </View>
    </ScrollView>
  );
}

interface DayRowProps {
  day: ForecastDay;
  isLast: boolean;
  canOpen: boolean; // today, or a past day with a journal page
  onPress: () => void;
}

function DayRow({ day, isLast, canOpen, onPress }: DayRowProps) {
  return (
    <Pressable style={[styles.row, !isLast && styles.rowDivider]} disabled={!canOpen} onPress={onPress}>
      <View style={styles.dayCell}>
        <Text style={typography.body}>{formatWeekdayDay(day.date)}</Text>
        {day.isToday && <View style={styles.todayDot} />}
      </View>
      <Text style={[typography.body, styles.phaseCell]}>{getPhaseLabel(day.phase)}</Text>
      <Text style={styles.iconCell}>{WEATHER_GLYPHS[day.weather.icon]}</Text>
      <Text style={[typography.body, styles.secondaryText, styles.labelCell]}>{day.weather.label}</Text>
    </Pressable>
  );
}

function PassedRow({ window, icon, isLast }: { window: PassedWindow; icon: WeatherIcon; isLast: boolean }) {
  return (
    <View style={[styles.row, styles.passedRow, !isLast && styles.rowDivider]}>
      <Text style={styles.passedIcon}>{WEATHER_GLYPHS[icon]}</Text>
      <View style={styles.passedText}>
        <Text style={typography.bodyStrong}>
          {formatMonthDay(window.startDate)} – {formatMonthDay(window.endDate)}
        </Text>
        <Text style={typography.label}>{window.lengthDays === 1 ? '1 day' : `${window.lengthDays} days`}</Text>
      </View>
      <View style={styles.badge}>
        <Text style={[typography.bodyStrong, styles.badgeText]}>{window.cycleLength}d cycle</Text>
      </View>
    </View>
  );
}

function Segment({ label, selected, onPress }: { label: string; selected: boolean; onPress: () => void }) {
  return (
    <Pressable style={[styles.segment, selected && styles.segmentSelected]} onPress={onPress}>
      <Text style={selected ? typography.bodyStrong : [typography.body, styles.secondaryText]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { gap: spacing.xxl, paddingHorizontal: sizes.screenGutter, paddingBottom: spacing.section },
  header: { gap: spacing.xs },
  secondaryText: { color: colors.textSecondary },
  hidden: { opacity: 0 },
  monthSwitcher: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 40,
    borderRadius: radii.pill,
    backgroundColor: colors.surfaceTranslucent,
    paddingHorizontal: spacing.xs,
  },
  monthArrow: { flex: 1, paddingHorizontal: spacing.md },
  monthArrowRight: { alignItems: 'flex-end' },
  monthCurrent: {
    paddingVertical: spacing.xs + 2,
    paddingHorizontal: spacing.lg,
    borderRadius: radii.pill,
    backgroundColor: colors.surfaceSolid,
  },
  group: { gap: spacing.md },
  card: { backgroundColor: colors.surface, borderRadius: radii.card },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: sizes.rowHeight,
    paddingHorizontal: spacing.lg,
  },
  rowDivider: { borderBottomWidth: sizes.hairline, borderBottomColor: colors.divider },
  dayCell: { width: '26%', flexDirection: 'row', alignItems: 'center', gap: spacing.xs + 2 },
  todayDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: colors.accent },
  phaseCell: { width: '30%', color: colors.textTertiary },
  iconCell: { width: '12%', fontSize: sizes.iconMd, textAlign: 'center' },
  labelCell: { flex: 1, textAlign: 'right' },
  passedHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  segmentTrack: {
    flexDirection: 'row',
    padding: 3,
    borderRadius: radii.pill,
    backgroundColor: colors.surfaceTranslucent,
  },
  segment: { paddingHorizontal: spacing.md, paddingVertical: 2, borderRadius: radii.pill },
  segmentSelected: { backgroundColor: colors.surfaceSolid },
  passedRow: { minHeight: 58, gap: spacing.md },
  passedIcon: { fontSize: sizes.iconMd },
  passedText: { flex: 1 },
  badge: {
    paddingVertical: 6,
    paddingHorizontal: spacing.md,
    borderRadius: radii.pill,
    backgroundColor: colors.badge,
  },
  badgeText: { color: colors.badgeText },
});
