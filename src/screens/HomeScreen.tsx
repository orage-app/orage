import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import SkyIllustration from '../components/SkyIllustration';
import { getCycleStatus } from '../domain/cycleStatus';
import { daysBetween, toISODate } from '../domain/dateMath';
import { getPhaseContent } from '../domain/phaseContent';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { RootStackParamList } from '../navigation/RootNavigator';
import { useCycleStore } from '../store/cycleStore';

const APPROACHING_DAYS = 3;

type HomeNavigation = NativeStackNavigationProp<RootStackParamList>;

function pluralDays(count: number): string {
  return count === 1 ? '1 day' : `${count} days`;
}

export default function HomeScreen() {
  const navigation = useNavigation<HomeNavigation>();
  const insets = useSafeAreaInsets();
  const settings = useCycleStore((s) => s.settings);
  const currentCycle = useCycleStore((s) => s.currentCycle);
  const history = useCycleStore((s) => s.history);
  const confirmPeriodStarted = useCycleStore((s) => s.confirmPeriodStarted);
  const confirmPeriodStopped = useCycleStore((s) => s.confirmPeriodStopped);

  // RootNavigator only shows MainTabs once onboarding has set settings + a current cycle.
  if (!settings || !currentCycle) return null;

  const status = getCycleStatus(settings, currentCycle, history);
  const todayISO = toISODate(new Date());
  const cycleDayNumber = daysBetween(currentCycle.periodStartDate, todayISO) + 1;

  const phaseContent =
    status.kind === 'period'
      ? getPhaseContent('menstrual')
      : status.kind === 'cycle'
        ? getPhaseContent(status.phase)
        : null; // 'late': the previous season is over, no current one

  const confirmStartedAction = { label: 'It started', onPress: () => confirmPeriodStarted(todayISO) };

  let bannerMessage: string;
  let bannerAction: { label: string; onPress: () => void };

  if (status.kind === 'period') {
    bannerMessage = status.overdue
      ? 'This storm is lasting longer than usual.'
      : 'Storm under way — take it easy.';
    bannerAction = { label: 'It stopped', onPress: () => confirmPeriodStopped(todayISO) };
  } else if (status.kind === 'late') {
    bannerMessage = `Still waiting — ${pluralDays(status.daysLate)} past the usual window.`;
    bannerAction = confirmStartedAction;
  } else if (status.daysUntilExpectedPeriod === 0) {
    bannerMessage = 'A storm is expected today.';
    bannerAction = confirmStartedAction;
  } else if (status.daysUntilExpectedPeriod <= APPROACHING_DAYS) {
    bannerMessage = `Storm expected in ~${pluralDays(status.daysUntilExpectedPeriod)}.`;
    bannerAction = confirmStartedAction;
  } else {
    // Ordinary day: the authored sky-mood line is the phase-appropriate copy.
    bannerMessage = phaseContent?.skyMood ?? '';
    bannerAction = confirmStartedAction;
  }

  const phaseTitle = phaseContent
    ? `${phaseContent.displayName} — ${phaseContent.clinicalName}`
    : 'Between seasons';

  let phaseDetail: string;
  if (status.kind === 'period') {
    phaseDetail = `Storm day ${status.dayOfPeriod}${status.overdue ? ' — lasting longer than usual' : ''}`;
  } else if (status.kind === 'cycle') {
    phaseDetail = `Day ${status.dayWithinPhase} of ${status.phaseLengthInDays} in this phase`;
  } else {
    phaseDetail = 'The next storm will show up whenever it shows up.';
  }

  const forecastLine =
    status.kind === 'cycle'
      ? status.daysUntilExpectedPeriod === 0
        ? 'Next storm expected today'
        : `Next storm expected in ~${pluralDays(status.daysUntilExpectedPeriod)}`
      : null;

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={[styles.content, { paddingTop: insets.top + 8 }]}
    >
      <View style={styles.banner}>
        <Text style={styles.bannerText}>{bannerMessage}</Text>
        <Pressable style={styles.bannerAction} onPress={bannerAction.onPress}>
          <Text style={styles.bannerActionText}>{bannerAction.label}</Text>
        </Pressable>
      </View>

      <SkyIllustration referenceDay={status.referenceDay} />

      <View style={styles.info}>
        <Text style={styles.cycleDay}>Cycle day {cycleDayNumber}</Text>
        <Text style={styles.phaseTitle}>{phaseTitle}</Text>
        <Text style={styles.phaseDetail}>{phaseDetail}</Text>
        {forecastLine && <Text style={styles.phaseDetail}>{forecastLine}</Text>}
      </View>

      <Pressable
        style={styles.logButton}
        onPress={() => navigation.navigate('Journal', { date: todayISO })}
      >
        <Text style={styles.logButtonText}>Log today</Text>
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { gap: 16, paddingBottom: 24 },
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginHorizontal: 24,
    backgroundColor: '#eef2f6',
    borderWidth: 1,
    borderColor: '#d8e0e8',
    borderRadius: 8,
    paddingVertical: 10,
    paddingHorizontal: 14,
  },
  bannerText: { flex: 1, fontSize: 14 },
  bannerAction: {
    paddingVertical: 8,
    paddingHorizontal: 14,
    backgroundColor: '#3a5a78',
    borderRadius: 8,
  },
  bannerActionText: { color: '#fff', fontSize: 13, fontWeight: '600' },
  info: { gap: 4, marginHorizontal: 24 },
  cycleDay: { fontSize: 13, color: '#888' },
  phaseTitle: { fontSize: 20, fontWeight: '600' },
  phaseDetail: { fontSize: 14, color: '#555' },
  logButton: {
    marginHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 8,
    backgroundColor: '#3a5a78',
    alignItems: 'center',
  },
  logButtonText: { color: '#fff', fontSize: 16, fontWeight: '600' },
});
