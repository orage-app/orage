import { useCallback, useEffect, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import ForecastCalendar from '../components/forecast/ForecastCalendar';
import ForecastFeed from '../components/forecast/ForecastFeed';
import { ForecastViewHandle, ForecastViewProps } from '../components/forecast/forecastView';
import { PressableScale, Reveal, ScreenBackground, ScreenTitle, SegmentedControl } from '../components/ui';
import { getEffectiveAverages } from '../domain/cycleStats';
import { formatCycleDay, getCycleDayNumber } from '../domain/cycleStatus';
import { formatMonthDay, monthIndex, monthOf, shiftMonth } from '../domain/dateMath';
import { useTodayISO } from '../hooks/useTodayISO';
import { t } from '../i18n';
import { RootStackParamList } from '../navigation/RootNavigator';
import { useCycleStore } from '../store/cycleStore';
import { useLogStore } from '../store/logStore';
import { ForecastView, usePrefsStore } from '../store/prefsStore';
import { colors, durations, easings, gradients, maxFontScale, radii, shadows, sizes, spacing, typography } from '../theme';

const MONTHS_AHEAD = 6;
const MONTHS_BACK = 12;

type ForecastNavigation = NativeStackNavigationProp<RootStackParamList>;
const viewOptions = (): { value: ForecastView; label: string }[] => [
  { value: 'list', label: t('forecast.view.list') },
  { value: 'calendar', label: t('forecast.view.calendar') },
];

// Two ways to read the same forecast: a list from today onwards, or a month calendar, reopened on
// the one last picked. The title, the switch and the "Today" pill (while today is off screen) stay
// pinned above either.
export default function ForecastScreen() {
  const navigation = useNavigation<ForecastNavigation>();
  const insets = useSafeAreaInsets();
  const settings = useCycleStore((s) => s.settings);
  const currentCycle = useCycleStore((s) => s.currentCycle);
  const history = useCycleStore((s) => s.history);
  const logsByDate = useLogStore((s) => s.logsByDate);
  const lightRainDays = useLogStore((s) => s.lightRainDays);

  const view = usePrefsStore((s) => s.forecastView);
  const setView = usePrefsStore((s) => s.setForecastView);
  const [todayVisible, setTodayVisible] = useState(true);
  const shownView = useRef<ForecastViewHandle>(null);
  const reduceMotion = useReducedMotion();
  const todayOpacity = useSharedValue(0);
  useEffect(() => {
    const target = todayVisible ? 0 : 1;
    todayOpacity.value = reduceMotion ? target : withTiming(target, { duration: durations.base, easing: easings.standard });
  }, [todayVisible, reduceMotion, todayOpacity]);
  const todayStyle = useAnimatedStyle(() => ({ opacity: todayOpacity.value }));
  // The title and switch are drawn first, the view a frame later: the page shows at once, its
  // days filling in just after.
  const [bodyShown, setBodyShown] = useState(false);
  useEffect(() => {
    const frame = requestAnimationFrame(() => setBodyShown(true));
    return () => cancelAnimationFrame(frame);
  }, []);
  const openDay = useCallback((date: string) => navigation.navigate('Journal', { date }), [navigation]);
  const openStorm = useCallback((storm: number) => navigation.navigate('YourCycles', { storm }), [navigation]);

  const todayISO = useTodayISO();

  // RootNavigator only shows MainTabs once onboarding has set settings + a current cycle.
  if (!settings || !currentCycle) return null;

  const averages = getEffectiveAverages(history, currentCycle.periodStartDate, settings);
  const cycleDayNumber = getCycleDayNumber(currentCycle.periodStartDate, todayISO);

  // Months before the first recorded cycle show cycles estimated from the averages.
  const thisMonth = monthOf(todayISO);
  const firstRecordedMonth = monthOf(history[0]?.periodStartDate ?? currentCycle.periodStartDate);
  const backLimit = shiftMonth(thisMonth, -MONTHS_BACK);
  const earliestMonth = monthIndex(firstRecordedMonth) < monthIndex(backLimit) ? firstRecordedMonth : backLimit;
  const forecast: ForecastViewProps = {
    settings,
    currentCycle,
    history,
    lightRainDays,
    logsByDate,
    todayISO,
    earliest: earliestMonth,
    latest: shiftMonth(thisMonth, MONTHS_AHEAD),
    onOpenDay: openDay,
    onOpenStorm: openStorm,
    onTodayVisibleChange: setTodayVisible,
    ref: shownView,
  };

  return (
    <ScreenBackground gradient={gradients.forecast}>
      <Reveal index={0} style={[styles.header, { paddingTop: insets.top + spacing.section }]}>
        <ScreenTitle
          title={t('forecast.title')}
          subtitle={t('forecast.subtitle', {
            date: formatMonthDay(currentCycle.periodStartDate),
            day: formatCycleDay(cycleDayNumber, averages.cycleLength),
          })}
        />
        <View style={styles.controls}>
          <View style={styles.switch}>
            <SegmentedControl options={viewOptions()} value={view} onChange={setView} />
          </View>
          {/* Always in place, only faded in while today is off screen, so the switch never moves. */}
          <Animated.View
            style={[todayStyle, { pointerEvents: todayVisible ? 'none' : 'auto' }]}
            accessibilityElementsHidden={todayVisible}
            importantForAccessibility={todayVisible ? 'no-hide-descendants' : 'auto'}
          >
            <PressableScale
              style={styles.todayPill}
              onPress={() => shownView.current?.goToToday()}
              accessibilityRole="button"
              accessibilityLabel={t('forecast.backToToday')}
            >
              <Text style={typography.bodyStrong} maxFontSizeMultiplier={maxFontScale.pill}>
                {t('date.today')}
              </Text>
            </PressableScale>
          </Animated.View>
        </View>
      </Reveal>

      <Reveal index={1} style={styles.body}>
        {bodyShown && // Keyed by today: a new day rebuilds the list from it and puts the Calendar back on it.
          (view === 'list' ? <ForecastFeed key={todayISO} {...forecast} /> : <ForecastCalendar key={todayISO} {...forecast} />)}
      </Reveal>
    </ScreenBackground>
  );
}

const styles = StyleSheet.create({
  header: { gap: spacing.lg, paddingHorizontal: sizes.screenGutter, paddingBottom: spacing.sm },
  controls: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  // Takes the room left by the Today pill, but the track itself only hugs its labels.
  switch: { flex: 1, alignItems: 'flex-start' },
  // As tall as the List / Calendar track beside it, with the same padding as its segments.
  todayPill: {
    height: sizes.segmentHeight + sizes.segmentPadding * 2,
    justifyContent: 'center',
    paddingHorizontal: spacing.md + spacing.xs,
    borderRadius: radii.pill,
    backgroundColor: colors.surfaceSolid,
    ...shadows.soft, // like the switch's thumb, so it lifts off the pale page
  },
  body: { flex: 1 },
});
