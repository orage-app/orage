import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import { CompositeNavigationProp, RouteProp, useNavigation, useRoute } from '@react-navigation/native';
import { BottomTabNavigationProp } from '@react-navigation/bottom-tabs';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import Wordmark from '../components/brand/Wordmark';
import { IconName } from '../components/Icon';
import AlertBanner from '../components/home/AlertBanner';
import DayTiles, { DayForecast } from '../components/home/DayTiles';
import YourCyclesCard from '../components/home/YourCyclesCard';
import PhaseCard from '../components/home/PhaseCard';
import ReminderOfferCard from '../components/home/ReminderOfferCard';
import StormSheet from '../components/home/StormSheet';
import { IconButton, ScreenTitle, ScrollScreen, SectionHeader, SkyHeader } from '../components/ui';
import { addDays, formatRelativeDay } from '../domain/dateMath';
import { getCurrentCycleSummary, getDayStatus } from '../domain/forecast';
import { getDayWeather, LIGHT_RAIN, STORM_INCOMING_DAYS } from '../domain/weather';
import { useReminderOffer } from '../hooks/useReminderOffer';
import { usePassedCycles } from '../hooks/usePassedCycles';
import { useTodayStatus } from '../hooks/useTodayStatus';
import { RootStackParamList } from '../navigation/RootNavigator';
import { MainTabsParamList } from '../navigation/TabNavigator';
import { useLogStore } from '../store/logStore';
import { spacing } from '../theme';

type HomeNavigation = CompositeNavigationProp<
  BottomTabNavigationProp<MainTabsParamList, 'Home'>,
  NativeStackNavigationProp<RootStackParamList>
>;

const FORECAST_DAYS = 3;
// Once Home has settled, the Forecast tab is built out of sight (its long list takes a moment), so
// it opens at once.
const FORECAST_PRELOAD_DELAY = 1500;

function pluralDays(count: number): string {
  return count === 1 ? '1 day' : `${count} days`;
}

export default function HomeScreen() {
  const navigation = useNavigation<HomeNavigation>();
  useEffect(() => {
    const timer = setTimeout(() => navigation.preload('Forecast'), FORECAST_PRELOAD_DELAY);
    return () => clearTimeout(timer);
  }, [navigation]);
  const openUpdate = useRoute<RouteProp<MainTabsParamList, 'Home'>>().params?.openUpdate;
  const today = useTodayStatus();
  const todayPageBlank = useLogStore((s) => (today ? !s.logsByDate[today.todayISO] : false));
  const lightRainToday = useLogStore((s) => (today ? s.lightRainDays.includes(today.todayISO) : false));
  const stormOffer = useReminderOffer('storm');
  const passed = usePassedCycles();

  // RootNavigator only shows MainTabs once onboarding has set settings + a current cycle.
  if (!today) return null;
  const { status, todayISO, settings, currentCycle, history, daily } = today;

  let bannerMessage: string;
  // An ordinary day's banner takes the icon of today's painting, like the row below.
  let bannerIcon: IconName = getDayWeather(status, todayISO).icon;

  if (status.kind === 'period') {
    bannerMessage = status.overdue ? 'This storm is lasting longer than usual.' : 'Storm under way — take it easy.';
    bannerIcon = 'cloud-lightning';
  } else if (lightRainToday) {
    bannerMessage = 'Light rain today, not a storm.';
    bannerIcon = LIGHT_RAIN.icon;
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
    // Ordinary day: the banner just asks, like the landing page; storm news replaces it when needed.
    bannerMessage = 'How is the weather today?';
  }

  const days: DayForecast[] = Array.from({ length: FORECAST_DAYS }, (_, i) => {
    const date = addDays(todayISO, i);
    const dayStatus = i === 0 ? status : getDayStatus(settings, currentCycle, history, date, todayISO).status;
    const weather = getDayWeather(dayStatus, date, i === 0 && lightRainToday);
    return { date, label: formatRelativeDay(date, todayISO), weather };
  });

  return (
    <ScrollScreen
      gradient={today.gradient}
      topPadding={spacing.xl}
      reveal
      backdrop={<SkyHeader painting={today.painting} season={today.seasonKey} />}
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
        <AlertBanner
          icon={bannerIcon}
          message={bannerMessage}
          renderSheet={(close, fromSignal) => (
            <StormSheet currentCycle={currentCycle} todayISO={todayISO} onClose={close} startOnStorm={fromSignal} />
          )}
          openSignal={openUpdate}
        />
      </View>

      <DayTiles days={days} />

      {stormOffer.visible && <ReminderOfferCard {...stormOffer} />}

      <YourCyclesCard
        current={getCurrentCycleSummary(currentCycle, todayISO)}
        passed={passed}
        onOpen={(storm) => navigation.navigate('YourCycles', { storm })}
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
