import { useRef, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeInLeft, FadeInRight } from 'react-native-reanimated';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import ForecastDayRow from '../components/forecast/ForecastDayRow';
import MonthSwitcher, { MonthKey } from '../components/forecast/MonthSwitcher';
import { Card, Divider, Reveal, ScreenTitle, ScrollScreen, useRevealStyle } from '../components/ui';
import { getEffectiveAverages } from '../domain/cycleStats';
import { daysBetween, formatMonthDay, getTodayISO, MONTH_NAMES, parseISODate } from '../domain/dateMath';
import { getMonthForecast, PhaseGroup } from '../domain/forecast';
import { canOpenJournal } from '../domain/journal';
import { getPhaseContent, getPhaseLabel } from '../domain/phaseContent';
import { RootStackParamList } from '../navigation/RootNavigator';
import { useCycleStore } from '../store/cycleStore';
import { useLogStore } from '../store/logStore';
import { durations, gradients, spacing, typography } from '../theme';

const MONTHS_AHEAD = 3;
const MONTHS_BACK = 12;

type ForecastNavigation = NativeStackNavigationProp<RootStackParamList>;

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
  // Season first, the clinical name only as the quiet second word ("Autumn · Luteal · Days 17–28").
  const name = group.phase === 'late' ? getPhaseLabel('late') : `${getPhaseContent(group.phase).displayName} · ${getPhaseLabel(group.phase)}`;
  return `${name} · ${days}${group.isEstimated ? ' · estimated' : ''}`;
}

export default function ForecastScreen() {
  const navigation = useNavigation<ForecastNavigation>();
  const settings = useCycleStore((s) => s.settings);
  const currentCycle = useCycleStore((s) => s.currentCycle);
  const history = useCycleStore((s) => s.history);
  const logsByDate = useLogStore((s) => s.logsByDate);
  const lightRainDays = useLogStore((s) => s.lightRainDays);

  const todayISO = getTodayISO();
  const thisMonth = monthOf(todayISO);
  const [shownMonth, setShownMonth] = useState<MonthKey>(thisMonth);
  const [direction, setDirection] = useState<-1 | 1>(1); // which side the next month slides in from
  const [monthChanged, setMonthChanged] = useState(false); // the first month is part of the screen's reveal
  const monthReveal = useRevealStyle(2);

  // Opening the tab (or coming back to this month) scrolls to the group holding today.
  const scrollRef = useRef<ScrollView>(null);
  const scrollToToday = useRef(true);
  const layout = useRef<{ monthY?: number; todayGroupY?: number }>({});
  const tryScrollToToday = () => {
    const { monthY, todayGroupY } = layout.current;
    if (!scrollToToday.current || monthY === undefined || todayGroupY === undefined) return;
    scrollToToday.current = false;
    scrollRef.current?.scrollTo({ y: monthY + todayGroupY - spacing.xxl, animated: true });
  };

  // RootNavigator only shows MainTabs once onboarding has set settings + a current cycle.
  if (!settings || !currentCycle) return null;

  const averages = getEffectiveAverages(history, currentCycle.periodStartDate, settings);
  const cycleDayNumber = daysBetween(currentCycle.periodStartDate, todayISO) + 1;
  const groups = getMonthForecast(settings, currentCycle, history, shownMonth.year, shownMonth.month, todayISO, lightRainDays);

  // Months before the first recorded cycle show cycles estimated from the averages.
  const firstRecordedMonth = monthOf(history[0]?.periodStartDate ?? currentCycle.periodStartDate);
  const backLimit = shiftMonth(thisMonth, -MONTHS_BACK);
  const earliestMonth = monthIndex(firstRecordedMonth) < monthIndex(backLimit) ? firstRecordedMonth : backLimit;
  const latestMonth = shiftMonth(thisMonth, MONTHS_AHEAD);
  const previousMonth = shiftMonth(shownMonth, -1);
  const nextMonth = shiftMonth(shownMonth, 1);
  const isCurrentMonth = monthIndex(shownMonth) === monthIndex(thisMonth);

  const showMonth = (month: MonthKey, towards: -1 | 1) => {
    setDirection(towards);
    setMonthChanged(true);
    setShownMonth(month);
    layout.current = {};
    scrollToToday.current = monthIndex(month) === monthIndex(thisMonth);
    if (!scrollToToday.current) scrollRef.current?.scrollTo({ y: 0, animated: false });
  };

  const entering = monthChanged ? (direction === 1 ? FadeInRight : FadeInLeft).duration(durations.base) : undefined;

  return (
    // Not ScrollScreen's `reveal`: the month's layout y must stay relative to the scroll content.
    <ScrollScreen ref={scrollRef} gradient={gradients.forecast}>
      <Reveal index={0}>
        <ScreenTitle
          title={`${averages.cycleLength}-Day Forecast`}
          subtitle={`Cycle started ${formatMonthDay(currentCycle.periodStartDate)} · Day ${cycleDayNumber} of ${averages.cycleLength}`}
        />
      </Reveal>

      <Reveal index={1}>
        <MonthSwitcher
          shown={shownMonth}
          previous={monthIndex(previousMonth) >= monthIndex(earliestMonth) ? previousMonth : undefined}
          next={monthIndex(nextMonth) <= monthIndex(latestMonth) ? nextMonth : undefined}
          isCurrent={isCurrentMonth}
          onChange={showMonth}
          onToday={() => showMonth(thisMonth, monthIndex(thisMonth) > monthIndex(shownMonth) ? 1 : -1)}
        />
      </Reveal>

      {/* Keyed by month, so each month slides in from the side it came from. */}
      <Animated.View
        key={monthIndex(shownMonth)}
        entering={entering}
        style={[styles.month, monthReveal]}
        onLayout={(e) => {
          layout.current.monthY = e.nativeEvent.layout.y;
          tryScrollToToday();
        }}
      >
        <Text style={typography.cardTitle}>{MONTH_NAMES[shownMonth.month - 1]}</Text>

        {groups.map((group) => (
          <View
            key={group.days[0].date}
            style={styles.group}
            onLayout={(e) => {
              if (!group.days.some((d) => d.isToday)) return;
              layout.current.todayGroupY = e.nativeEvent.layout.y;
              tryScrollToToday();
            }}
          >
            <Text style={[typography.label, styles.groupLabel]}>{groupLabel(group)}</Text>
            <Card>
              {group.days.map((day, i) => (
                <View key={day.date}>
                  {i > 0 && <Divider inset={false} />}
                  <ForecastDayRow
                    day={day}
                    hasPage={!!logsByDate[day.date]}
                    canOpen={canOpenJournal(day.date, todayISO, !!logsByDate[day.date])}
                    onPress={() => navigation.navigate('Journal', { date: day.date })}
                  />
                </View>
              ))}
            </Card>
          </View>
        ))}
      </Animated.View>
    </ScrollScreen>
  );
}

const styles = StyleSheet.create({
  month: { gap: spacing.xxl },
  group: { gap: spacing.md },
  groupLabel: { fontSize: typography.body.fontSize },
});
