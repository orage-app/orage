import { ReactNode, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import appConfig from '../../app.json';
import { getCycleLengths, getEffectiveAverages, getPeriodLengths } from '../domain/cycleStats';
import { getCycleStatus } from '../domain/cycleStatus';
import { addDays, daysBetween, formatMonthDay, parseISODate, toISODate } from '../domain/dateMath';
import { getPhaseContent, getPhaseLabel, getSeasonDay } from '../domain/phaseContent';
import { clampDate, clampLength, getStormStartBounds, LengthKind, LENGTH_BOUNDS } from '../domain/settings';
import IconGallery from '../dev/IconGallery';
import { buildSampleJournal, SAMPLE_DAYS } from '../dev/journalSeed';
import { useCycleStore } from '../store/cycleStore';
import { useLogStore } from '../store/logStore';
import { clearAllData, exportAllData } from '../store/userData';
import { colors, radii, sizes, spacing, typography } from '../theme';

type EditingRow = 'start' | LengthKind | null;

export default function SettingsScreen() {
  const insets = useSafeAreaInsets();
  const settings = useCycleStore((s) => s.settings);
  const currentCycle = useCycleStore((s) => s.currentCycle);
  const history = useCycleStore((s) => s.history);
  const setSettings = useCycleStore((s) => s.setSettings);
  const setCurrentPeriodStart = useCycleStore((s) => s.setCurrentPeriodStart);
  const [editing, setEditing] = useState<EditingRow>(null);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [exportError, setExportError] = useState(false);

  // RootNavigator only shows MainTabs once onboarding has set settings + a current cycle.
  if (!settings || !currentCycle) return null;

  const todayISO = toISODate(new Date());
  const averages = getEffectiveAverages(history, currentCycle.periodStartDate, settings);
  const status = getCycleStatus(settings, currentCycle, history);
  const season = getSeasonDay(status, averages.periodLength);
  const seasonName = season.betweenSeasons ? 'Between seasons' : getPhaseContent(season.phase).displayName;
  const cycleDayNumber = daysBetween(currentCycle.periodStartDate, todayISO) + 1;
  const cyclesLearnedFrom = getCycleLengths(history, currentCycle.periodStartDate).length;
  const stormsLearnedFrom = getPeriodLengths(history).length;
  // Once enough storms are recorded, the forecast uses the learned lengths, so they're shown read-only.
  // The storm length stays editable if no storm end was ever confirmed (it still uses the estimate).
  const cycleLearned = averages.isFromHistory;
  const stormLearned = averages.isFromHistory && stormsLearnedFrom > 0;
  const startBounds = getStormStartBounds(currentCycle, history, todayISO);

  const toggle = (row: Exclude<EditingRow, null>) => setEditing(editing === row ? null : row);

  const changeLength = (kind: LengthKind, delta: number) => {
    const key = kind === 'storm' ? 'averagePeriodLength' : 'averageCycleLength';
    setSettings({ ...settings, [key]: clampLength(kind, settings[key] + delta) });
  };

  const changeStart = (delta: number) =>
    setCurrentPeriodStart(clampDate(addDays(currentCycle.periodStartDate, delta), startBounds));

  const runExport = async () => {
    setExportError(false);
    try {
      await exportAllData();
    } catch {
      setExportError(true);
    }
  };

  const learnedNote = (count: number) => `Learned from your last ${count} storms`;

  return (
    <ScrollView style={styles.screen} contentContainerStyle={[styles.content, { paddingTop: insets.top + spacing.section }]}>
      <Text style={typography.title}>Settings</Text>

      <View style={styles.card}>
        <View style={styles.statusRow}>
          <Text style={typography.bodyStrong}>
            {seasonName} · {getPhaseLabel(season.phase)} · Day {cycleDayNumber}
          </Text>
          <View style={styles.accentDot} />
        </View>
      </View>

      <Section title="My rhythm">
        <Row
          label="Last storm"
          value={formatStartDate(currentCycle.periodStartDate, todayISO)}
          onPress={() => toggle('start')}
        />
        {editing === 'start' && (
          <Stepper
            value={formatStartDate(currentCycle.periodStartDate, todayISO)}
            onMinus={() => changeStart(-1)}
            onPlus={() => changeStart(1)}
            minusDisabled={!!startBounds.min && currentCycle.periodStartDate <= startBounds.min}
            plusDisabled={currentCycle.periodStartDate >= startBounds.max}
          />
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
          />
        )}
      </Section>

      <Section title="Your data">
        <Row label="Export my data" note={exportError ? "Couldn't export, please try again" : undefined} onPress={runExport} />
        <Divider />
        {confirmingDelete ? (
          <View style={styles.row}>
            <Pressable onPress={clearAllData} style={styles.rowFill}>
              <Text style={typography.body}>Tap again to delete everything</Text>
            </Pressable>
            <Pressable onPress={() => setConfirmingDelete(false)} hitSlop={spacing.sm}>
              <Text style={[typography.body, styles.secondary]}>Cancel</Text>
            </Pressable>
          </View>
        ) : (
          <Row
            label="Delete my data"
            note="Removes your storms, forecast and journal pages from this phone."
            onPress={() => setConfirmingDelete(true)}
          />
        )}
      </Section>

      <Text style={[typography.caption, styles.version]}>Orage v{appConfig.expo.version}</Text>

      {__DEV__ && <JournalDevTools />}
      {__DEV__ && <IconGallery />}
    </ScrollView>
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

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View style={styles.section}>
      <Text style={[typography.label, styles.sectionTitle]}>{title}</Text>
      <View style={styles.card}>{children}</View>
    </View>
  );
}

function Row({ label, value, note, onPress }: { label: string; value?: string; note?: string; onPress?: () => void }) {
  return (
    <Pressable
      disabled={!onPress}
      onPress={onPress}
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}
    >
      <View style={styles.rowFill}>
        <Text style={typography.body}>{label}</Text>
        {note && <Text style={[typography.label, styles.note]}>{note}</Text>}
      </View>
      {value && <Text style={[typography.body, styles.secondary]}>{value}</Text>}
      {onPress && <Text style={[typography.body, styles.chevron]}>›</Text>}
    </Pressable>
  );
}

function Stepper(props: {
  value: string;
  onMinus: () => void;
  onPlus: () => void;
  minusDisabled: boolean;
  plusDisabled: boolean;
}) {
  return (
    <View style={styles.stepper}>
      <StepButton label="‹" onPress={props.onMinus} disabled={props.minusDisabled} />
      <Text style={[typography.bodyStrong, styles.stepValue]}>{props.value}</Text>
      <StepButton label="›" onPress={props.onPlus} disabled={props.plusDisabled} />
    </View>
  );
}

function StepButton({ label, onPress, disabled }: { label: string; onPress: () => void; disabled: boolean }) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      hitSlop={spacing.sm}
      style={({ pressed }) => [styles.stepButton, (pressed || disabled) && styles.pressed]}
    >
      <Text style={typography.section}>{label}</Text>
    </Pressable>
  );
}

function Divider() {
  return <View style={styles.divider} />;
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
  const todayISO = toISODate(new Date());

  return (
    <View style={styles.devTools}>
      <Text style={typography.label}>Journal (dev) · {pageCount} pages</Text>
      <DevButton
        label={`Add sample pages (past ${SAMPLE_DAYS} days)`}
        onPress={() => settings && currentCycle && addLogs(buildSampleJournal(settings, currentCycle, history, todayISO))}
      />
      <DevButton label="Clear today's page" onPress={() => clearLog(todayISO)} />
      <DevButton label="Clear all pages" onPress={clearAllLogs} />
    </View>
  );
}

function DevButton({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable style={({ pressed }) => [styles.devButton, pressed && styles.pressed]} onPress={onPress}>
      <Text style={typography.body}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { paddingHorizontal: sizes.screenGutter, paddingBottom: 110, gap: spacing.xxl },
  card: { backgroundColor: colors.surface, borderRadius: radii.card, overflow: 'hidden' },
  statusRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, padding: spacing.lg },
  accentDot: { width: 8, height: 8, borderRadius: radii.pill, backgroundColor: colors.accent },
  section: { gap: spacing.sm },
  sectionTitle: { paddingHorizontal: spacing.lg },
  row: {
    minHeight: sizes.rowHeight,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
  },
  rowFill: { flex: 1, gap: spacing.xs },
  note: { color: colors.textTertiary },
  secondary: { color: colors.textSecondary },
  chevron: { color: colors.textTertiary },
  divider: { height: sizes.hairline, backgroundColor: colors.divider, marginHorizontal: spacing.lg },
  stepper: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xxl,
    paddingBottom: spacing.lg,
  },
  stepButton: {
    width: sizes.journalButton,
    height: sizes.segmentHeight + spacing.sm,
    borderRadius: radii.pill,
    backgroundColor: colors.divider,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepValue: { minWidth: 96, textAlign: 'center' },
  version: { textAlign: 'center' },
  devTools: { alignItems: 'center', gap: spacing.sm },
  devButton: {
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.lg,
    backgroundColor: colors.divider,
    borderRadius: radii.pill,
  },
  pressed: { opacity: 0.6 },
});
