import { useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { BottomSheetModal } from '@gorhom/bottom-sheet';
import appConfig from '../../app.json';
import StormCalendar from '../components/home/StormCalendar';
import {
  AccentDot,
  Button,
  Card,
  Divider,
  Row,
  ScreenTitle,
  ScrollScreen,
  SectionHeader,
  SheetModal,
  Stepper,
} from '../components/ui';
import { getCycleLengths, getPeriodLengths } from '../domain/cycleStats';
import { daysBetween, formatMonthDay, getTodayISO, parseISODate } from '../domain/dateMath';
import { clampLength, getStormStartBounds, LengthKind, LENGTH_BOUNDS } from '../domain/settings';
import IconGallery from '../dev/IconGallery';
import SkyGallery from '../dev/SkyGallery';
import { buildSampleJournal, SAMPLE_DAYS } from '../dev/journalSeed';
import { useTodayStatus } from '../hooks/useTodayStatus';
import { useCycleStore } from '../store/cycleStore';
import { useLogStore } from '../store/logStore';
import { clearAllData, exportAllData } from '../store/userData';
import { colors, gradients, spacing, typography } from '../theme';

type EditingRow = 'start' | LengthKind | null;

export default function SettingsScreen() {
  const today = useTodayStatus();
  const setSettings = useCycleStore((s) => s.setSettings);
  const setCurrentPeriodStart = useCycleStore((s) => s.setCurrentPeriodStart);
  const [editing, setEditing] = useState<EditingRow>(null);
  const [exportError, setExportError] = useState(false);
  const deleteSheet = useRef<BottomSheetModal>(null);

  // RootNavigator only shows MainTabs once onboarding has set settings + a current cycle.
  if (!today) return null;
  const { settings, currentCycle, history, averages, todayISO } = today;

  const cyclesLearnedFrom = getCycleLengths(history, currentCycle.periodStartDate).length;
  const stormsLearnedFrom = getPeriodLengths(history).length;
  // Once enough storms are recorded, the forecast uses the learned lengths, so they're shown read-only.
  // The storm length stays editable if no storm end was ever confirmed (it still uses the estimate).
  const cycleLearned = averages.isFromHistory;
  const stormLearned = averages.isFromHistory && stormsLearnedFrom > 0;
  const startBounds = getStormStartBounds(currentCycle, history, todayISO);

  const toggle = (row: Exclude<EditingRow, null>) => {
    setEditing(editing === row ? null : row);
  };

  const changeLength = (kind: LengthKind, delta: number) => {
    const key = kind === 'storm' ? 'averagePeriodLength' : 'averageCycleLength';
    setSettings({ ...settings, [key]: clampLength(kind, settings[key] + delta) });
  };

  const changeStart = (dateISO: string) => {
    setCurrentPeriodStart(dateISO);
  };

  const runExport = async () => {
    setExportError(false);
    try {
      await exportAllData();
    } catch {
      setExportError(true);
    }
  };

  const deleteEverything = () => {
    deleteSheet.current?.dismiss();
    clearAllData();
  };

  const learnedNote = (count: number) => `Learned from your last ${count} storms`;

  return (
    <>
      <ScrollScreen gradient={gradients.settings} reveal>
        <ScreenTitle title="Settings" />

        <Card>
          <View style={styles.statusRow}>
            <Text style={typography.bodyStrong}>
              {today.seasonName} · {today.phaseLabel} · Day {daysBetween(currentCycle.periodStartDate, todayISO) + 1}
            </Text>
            <AccentDot />
          </View>
        </Card>

        <View style={styles.section}>
          <SectionHeader label="My rhythm" inset />
          <Card>
            <Row
              label="Last storm"
              value={formatStartDate(currentCycle.periodStartDate, todayISO)}
              onPress={() => toggle('start')}
            />
            {editing === 'start' && (
              <View style={styles.calendar}>
                <StormCalendar
                  bounds={startBounds}
                  todayISO={todayISO}
                  value={currentCycle.periodStartDate}
                  onChange={changeStart}
                />
              </View>
            )}
            <Divider />
            <Row
              label="Storm length"
              value={`${averages.periodLength} days`}
              note={stormLearned ? learnedNote(stormsLearnedFrom) : undefined}
              onPress={stormLearned ? undefined : () => toggle('storm')}
            />
            {editing === 'storm' && !stormLearned && (
              <Stepper
                value={`${settings.averagePeriodLength} days`}
                onMinus={() => changeLength('storm', -1)}
                onPlus={() => changeLength('storm', 1)}
                minusDisabled={settings.averagePeriodLength <= LENGTH_BOUNDS.storm.min}
                plusDisabled={settings.averagePeriodLength >= LENGTH_BOUNDS.storm.max}
                minusLabel="One day less"
                plusLabel="One day more"
              />
            )}
            <Divider />
            <Row
              label="Days between storms"
              value={`${averages.cycleLength} days`}
              note={cycleLearned ? learnedNote(cyclesLearnedFrom) : undefined}
              onPress={cycleLearned ? undefined : () => toggle('cycle')}
            />
            {editing === 'cycle' && !cycleLearned && (
              <Stepper
                value={`${settings.averageCycleLength} days`}
                onMinus={() => changeLength('cycle', -1)}
                onPlus={() => changeLength('cycle', 1)}
                minusDisabled={settings.averageCycleLength <= LENGTH_BOUNDS.cycle.min}
                plusDisabled={settings.averageCycleLength >= LENGTH_BOUNDS.cycle.max}
                minusLabel="One day less"
                plusLabel="One day more"
              />
            )}
          </Card>
        </View>

        <View style={styles.section}>
          <SectionHeader label="Your data" inset />
          <Card>
            <Row
              label="Export my data"
              note={exportError ? "Couldn't export, please try again" : undefined}
              onPress={runExport}
            />
            <Divider />
            <Row
              label="Delete my data"
              labelColor={colors.caution}
              onPress={() => deleteSheet.current?.present()}
            />
          </Card>
        </View>

        <Text style={[typography.caption, styles.version]}>Orage v{appConfig.expo.version}</Text>

        {__DEV__ && <JournalDevTools />}
        {__DEV__ && <IconGallery />}
        {__DEV__ && <SkyGallery />}
      </ScrollScreen>

      <SheetModal sheetRef={deleteSheet}>
        <Text style={typography.cardTitle}>Clear the whole sky?</Text>
        <Text style={[typography.body, styles.secondary]}>
          This removes your storms, forecast and journal pages from this phone. It can't be undone.
        </Text>
        <Button label="Delete my data" variant="secondary" color={colors.caution} onPress={deleteEverything} />
        <Button label="Keep my data" variant="link" onPress={() => deleteSheet.current?.dismiss()} />
      </SheetModal>
    </>
  );
}

// "Today", "Yesterday", or "Sep 20"
function formatStartDate(dateISO: string, todayISO: string): string {
  const daysAgo = daysBetween(dateISO, todayISO);
  if (daysAgo === 0) return 'Today';
  if (daysAgo === 1) return 'Yesterday';
  const label = formatMonthDay(dateISO);
  return parseISODate(dateISO).getUTCFullYear() === parseISODate(todayISO).getUTCFullYear()
    ? label
    : `${label}, ${parseISODate(dateISO).getUTCFullYear()}`;
}

// Dev builds only: lets a fresh install try past journal pages and rewrite today's.
function JournalDevTools() {
  const settings = useCycleStore((s) => s.settings);
  const currentCycle = useCycleStore((s) => s.currentCycle);
  const history = useCycleStore((s) => s.history);
  const addLogs = useLogStore((s) => s.addLogs);
  const clearLog = useLogStore((s) => s.clearLog);
  const clearAllLogs = useLogStore((s) => s.clearAllLogs);
  const pageCount = useLogStore((s) => Object.keys(s.logsByDate).length);
  const todayISO = getTodayISO();

  return (
    <View style={styles.section}>
      <SectionHeader label={`Journal (dev) · ${pageCount} pages`} inset />
      <Card>
        <Row
          label={`Add sample pages (past ${SAMPLE_DAYS} days)`}
          onPress={() => settings && currentCycle && addLogs(buildSampleJournal(settings, currentCycle, history, todayISO))}
        />
        <Divider />
        <Row label="Clear today's page" onPress={() => clearLog(todayISO)} />
        <Divider />
        <Row label="Clear all pages" onPress={clearAllLogs} />
      </Card>
    </View>
  );
}

const styles = StyleSheet.create({
  statusRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, padding: spacing.lg },
  section: { gap: spacing.md },
  calendar: { paddingHorizontal: spacing.sm, paddingBottom: spacing.sm },
  secondary: { color: colors.textSecondary },
  version: { textAlign: 'center' },
});
