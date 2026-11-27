import { ComponentType, useEffect } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { CompositeNavigationProp, RouteProp, useNavigation, useRoute } from '@react-navigation/native';
import { BottomTabNavigationProp } from '@react-navigation/bottom-tabs';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import Wordmark from '../components/brand/Wordmark';
import AlertBanner from '../components/home/AlertBanner';
import DayTiles from '../components/home/DayTiles';
import YourCyclesCard from '../components/home/YourCyclesCard';
import PhaseCard from '../components/home/PhaseCard';
import SeasonTitle from '../components/home/SeasonTitle';
import ReminderOfferCard from '../components/home/ReminderOfferCard';
import StormSheet from '../components/home/StormSheet';
import { IconButton, InkOnSky, ScrollScreen, SectionHeader, SkyHeader } from '../components/ui';
import { getCurrentCycleSummary } from '../domain/forecast';
import { getHomeBanner, getHomeStrip } from '../domain/home';
import { getSkyCredit } from '../domain/skies';
import { useReminderOffer } from '../hooks/useReminderOffer';
import { usePassedCycles } from '../hooks/usePassedCycles';
import { useTodayStatus } from '../hooks/useTodayStatus';
import { RootStackParamList } from '../navigation/RootNavigator';
import { MainTabsParamList } from '../navigation/TabNavigator';
import { useLogStore } from '../store/logStore';
import { colors, spacing, typography } from '../theme';
import { t } from '../i18n';

type HomeNavigation = CompositeNavigationProp<
  BottomTabNavigationProp<MainTabsParamList, 'Home'>,
  NativeStackNavigationProp<RootStackParamList>
>;

// Once Home has settled, the Forecast tab is built out of sight (its long list takes a moment), so
// it opens at once.
const FORECAST_PRELOAD_DELAY = 1500;

// Dev builds only: a bar to show Home and Season on any day of the cycle (src/dev/DayPreviewBar).
// eslint-disable-next-line @typescript-eslint/no-require-imports -- a static import would ship it
const DayPreviewBar: ComponentType | null = __DEV__ ? require('../dev/DayPreviewBar').default : null;

export default function HomeScreen() {
  const navigation = useNavigation<HomeNavigation>();
  useEffect(() => {
    const timer = setTimeout(() => navigation.preload('Forecast'), FORECAST_PRELOAD_DELAY);
    return () => clearTimeout(timer);
  }, [navigation]);
  const openUpdate = useRoute<RouteProp<MainTabsParamList, 'Home'>>().params?.openUpdate;

  // A tapped storm reminder opens the Update sheet through the openUpdate param (getReminderAction).
  // Once the banner has picked the param up it goes, so the banner remounting (a language change, or
  // a banner coming back later) can't fire it again (pain test MIN-2).
  useEffect(() => {
    if (openUpdate !== undefined) navigation.setParams({ openUpdate: undefined });
  }, [openUpdate, navigation]);
  const today = useTodayStatus();
  // The journal and the Update sheet save, so they go by the phone's today, never a dev preview day.
  const todayPageBlank = useLogStore((s) => (today ? !s.logsByDate[today.realTodayISO] : false));
  const lightRainToday = useLogStore((s) => (today ? s.lightRainDays.includes(today.todayISO) : false));
  const stormOffer = useReminderOffer('storm');
  const passed = usePassedCycles();

  // RootNavigator only shows MainTabs once onboarding has set settings + a current cycle.
  if (!today) return null;
  const { status, todayISO, realTodayISO, settings, currentCycle, history, daily } = today;

  const banner = getHomeBanner(status, today.next, todayISO, lightRainToday);
  const days = getHomeStrip(settings, currentCycle, history, todayISO, status, lightRainToday);
  const skyCredit = getSkyCredit(today.painting);

  return (
    <ScrollScreen
      gradient={today.gradient}
      topPadding={spacing.xl}
      reveal
      backdrop={<SkyHeader painting={today.painting} season={today.seasonKey} veil="wash" />}
    >
      {DayPreviewBar && <DayPreviewBar />}

      <View style={styles.headerRow}>
        <Wordmark />
        <IconButton
          icon="notebook"
          label={todayPageBlank ? t('home.journalBlank') : t('home.journal')}
          marker={todayPageBlank}
          onPress={() => navigation.navigate('Journal', { date: realTodayISO })}
        />
      </View>

      <InkOnSky>
        <SeasonTitle
          title={today.seasonName}
          phaseLabel={today.phaseLabel}
          dayText={today.dayText}
          explanation={daily.content.overview.summary}
        />
      </InkOnSky>

      {skyCredit && <Text style={[typography.hand, styles.skyCredit]}>{skyCredit}</Text>}

      <View style={styles.banner}>
        <AlertBanner
          icon={banner.icon}
          message={banner.message}
          renderSheet={(close, fromSignal) => (
            <StormSheet currentCycle={currentCycle} todayISO={realTodayISO} onClose={close} startOnStorm={fromSignal} />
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
        <SectionHeader label={t('home.todaysForecast')} />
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
  // A guest artist's signature on their sky, bottom right like on a painting (T7, the user's Figma).
  // Outside InkOnSky: a multiplied white would vanish.
  skyCredit: { color: colors.handOnSky, textAlign: 'right', marginTop: spacing.sm },
});
