import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { CompositeNavigationProp, useNavigation } from '@react-navigation/native';
import { BottomTabNavigationProp } from '@react-navigation/bottom-tabs';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import Wordmark from '../components/brand/Wordmark';
import { IconName } from '../components/Icon';
import AlertBanner, { BannerAction } from '../components/home/AlertBanner';
import DayForecastList, { DayForecast } from '../components/home/DayForecastList';
import MoodChips from '../components/home/MoodChips';
import PhaseCard from '../components/home/PhaseCard';
import { IconButton, ScreenTitle, ScrollScreen, SectionHeader, SegmentedControl, SkyHeader } from '../components/ui';
import { addDays, formatRelativeDay } from '../domain/dateMath';
import { getDayStatus } from '../domain/forecast';
import { getDayChips, getHomeWeather, STORM_INCOMING_DAYS } from '../domain/weather';
import { useTodayStatus } from '../hooks/useTodayStatus';
import { RootStackParamList } from '../navigation/RootNavigator';
import { MainTabsParamList } from '../navigation/TabNavigator';
import { useCycleStore } from '../store/cycleStore';
import { useLogStore } from '../store/logStore';
import { spacing } from '../theme';

type HomeNavigation = CompositeNavigationProp<
  BottomTabNavigationProp<MainTabsParamList, 'Home'>,
  NativeStackNavigationProp<RootStackParamList>
>;

type Range = '3' | '10';
const RANGE_OPTIONS: { value: Range; label: string }[] = [
  { value: '3', label: '3 days' },
  { value: '10', label: '10 days' },
];

function pluralDays(count: number): string {
  return count === 1 ? '1 day' : `${count} days`;
}

export default function HomeScreen() {
  const navigation = useNavigation<HomeNavigation>();
  const today = useTodayStatus();
  const confirmPeriodStarted = useCycleStore((s) => s.confirmPeriodStarted);
  const confirmPeriodStopped = useCycleStore((s) => s.confirmPeriodStopped);
  const todayPageBlank = useLogStore((s) => (today ? !s.logsByDate[today.todayISO] : false));
  const [range, setRange] = useState<Range>('3');

  // RootNavigator only shows MainTabs once onboarding has set settings + a current cycle.
  if (!today) return null;
  const { status, todayISO, settings, currentCycle, history, daily } = today;

  const startedAction: BannerAction = {
    title: 'Has a storm started?',
    hint: 'Confirm it started today. Your seasons and forecast will start over from today.',
    confirmLabel: 'It started',
    onConfirm: () => confirmPeriodStarted(todayISO),
  };

  let bannerMessage: string;
  let bannerAction = startedAction;
  let bannerIcon: IconName = getHomeWeather(status).icon;

  if (status.kind === 'period') {
    bannerMessage = status.overdue ? 'This storm is lasting longer than usual.' : 'Storm under way — take it easy.';
    bannerIcon = 'cloud-lightning';
    bannerAction = {
      title: 'Has the storm passed?',
      hint: 'Confirm it stopped today, so the forecast learns how long your storms last.',
      confirmLabel: 'It stopped',
      onConfirm: () => confirmPeriodStopped(todayISO),
    };
  } else if (status.kind === 'late') {
    bannerMessage = `Still waiting — ${pluralDays(status.daysLate)} past the usual window.`;
    bannerIcon = 'cloud';
  } else if (status.daysUntilExpectedPeriod === 0) {
    bannerMessage = 'A storm is expected today.';
    bannerIcon = 'cloud-lightning';
  } else if (status.daysUntilExpectedPeriod <= STORM_INCOMING_DAYS) {
    bannerMessage = `Storm expected in ~${pluralDays(status.daysUntilExpectedPeriod)}.`;
    bannerIcon = 'cloud-lightning';
  } else {
    // Ordinary day: the authored sky-mood line is the phase-appropriate copy.
    bannerMessage = daily.content.skyMood;
  }

  const days: DayForecast[] = Array.from({ length: Number(range) }, (_, i) => {
    const date = addDays(todayISO, i);
    const dayStatus = i === 0 ? status : getDayStatus(settings, currentCycle, history, date, todayISO).status;
    return { date, label: formatRelativeDay(date, todayISO), weather: getHomeWeather(dayStatus) };
  });

  return (
    <ScrollScreen
      gradient={today.gradient}
      topPadding={spacing.xl}
      backdrop={<SkyHeader referenceDay={status.referenceDay} season={today.seasonKey} gradient={today.gradient} />}
    >
      <View style={styles.headerRow}>
        <Wordmark />
        <IconButton
          icon="notebook"
          label={todayPageBlank ? "Journal, today's page is still blank" : 'Journal'}
          marker={todayPageBlank}
          onPress={() => navigation.navigate('Journal', { date: todayISO })}
        />
      </View>

      <ScreenTitle variant="display" title={today.seasonName} subtitle={today.subtitle} showDot />

      <View style={styles.banner}>
        <AlertBanner icon={bannerIcon} message={bannerMessage} action={bannerAction} />
      </View>

      <View style={styles.group}>
        <SectionHeader
          label={range === '3' ? 'Next 3 Days' : 'Next 10 Days'}
          right={<SegmentedControl options={RANGE_OPTIONS} value={range} onChange={setRange} />}
        />
        <DayForecastList days={days} />
      </View>

      <MoodChips chips={getDayChips(status)} />

      <View style={styles.group}>
        <SectionHeader variant="section" label="Today's forecast" />
        <PhaseCard
          seasonName={today.seasonName}
          phaseLabel={today.phaseLabel}
          daily={daily}
          onPress={() => navigation.navigate('Season')}
        />
      </View>
    </ScrollScreen>
  );
}

const styles = StyleSheet.create({
  headerRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  banner: { marginTop: spacing.section }, // lets the sky show between the title and the banner
  group: { gap: spacing.md },
});
