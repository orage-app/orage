import { StyleSheet, View } from 'react-native';
import { CompositeNavigationProp, useNavigation } from '@react-navigation/native';
import { BottomTabNavigationProp } from '@react-navigation/bottom-tabs';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import Wordmark from '../components/brand/Wordmark';
import { IconName } from '../components/Icon';
import AlertBanner, { BannerAction } from '../components/home/AlertBanner';
import DayTiles, { DayForecast } from '../components/home/DayTiles';
import PassedCyclesCard from '../components/home/PassedCyclesCard';
import PhaseCard from '../components/home/PhaseCard';
import { IconButton, ScreenTitle, ScrollScreen, SectionHeader, SkyHeader } from '../components/ui';
import { addDays, formatRelativeDay } from '../domain/dateMath';
import { getCurrentCycleSummary, getDayStatus, getPassedCycles } from '../domain/forecast';
import { getHomeWeather, STORM_INCOMING_DAYS } from '../domain/weather';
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

const FORECAST_DAYS = 3;

function pluralDays(count: number): string {
  return count === 1 ? '1 day' : `${count} days`;
}

export default function HomeScreen() {
  const navigation = useNavigation<HomeNavigation>();
  const today = useTodayStatus();
  const confirmPeriodStarted = useCycleStore((s) => s.confirmPeriodStarted);
  const confirmPeriodStopped = useCycleStore((s) => s.confirmPeriodStopped);
  const todayPageBlank = useLogStore((s) => (today ? !s.logsByDate[today.todayISO] : false));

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

  const days: DayForecast[] = Array.from({ length: FORECAST_DAYS }, (_, i) => {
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

      <DayTiles days={days} />

      <PassedCyclesCard
        current={getCurrentCycleSummary(currentCycle, todayISO)}
        passed={getPassedCycles(settings, currentCycle, history)}
        onSeeAll={() => navigation.navigate('PassedCycles')}
      />

      <View style={styles.group}>
        <SectionHeader label="Today's forecast" />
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
  banner: { marginTop: spacing.section, marginBottom: -spacing.sm }, // sky shows above, tiles sit close below
  group: { gap: spacing.md },
});
