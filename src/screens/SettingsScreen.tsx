import { useEffect, useRef, useState } from 'react';
import { AppState, StyleSheet, Text, View } from 'react-native';
import { BottomSheetModal } from '@gorhom/bottom-sheet';
import appConfig from '../../app.json';
import StormForm from '../components/home/StormForm';
import {
  AccentDot,
  Button,
  Card,
  Chip,
  Divider,
  PressableScale,
  Row,
  ScreenTitle,
  ScrollScreen,
  SectionHeader,
  SheetModal,
  Stepper,
  Toggle,
} from '../components/ui';
import { getCycleLengths, getPeriodLengths } from '../domain/cycleStats';
import { getCycleDayNumber } from '../domain/cycleStatus';
import { daysBetween, formatMonthDay, parseISODate } from '../domain/dateMath';
import {
  formatReminderTime,
  isJournalTimeAtBound,
  JOURNAL_FREQUENCIES,
  journalFrequencyLabel,
  JournalFrequency,
  ReminderKind,
  shiftJournalTime,
} from '../domain/reminders';
import { clampLength, LengthKind, LENGTH_BOUNDS } from '../domain/settings';
import IconGallery from '../dev/IconGallery';
import SkyGallery from '../dev/SkyGallery';
import { buildSampleJournal, SAMPLE_DAYS } from '../dev/journalSeed';
import { useTodayISO } from '../hooks/useTodayISO';
import { useTodayStatus } from '../hooks/useTodayStatus';
import { useCycleStore } from '../store/cycleStore';
import { useLogStore } from '../store/logStore';
import {
  getNotificationPermission,
  NotificationPermission,
  notificationsSupported,
  openNotificationSettings,
  requestNotificationPermission,
} from '../store/notifications';
import { usePrefsStore } from '../store/prefsStore';
import { getScheduledReminders, ScheduledReminder, sendTestReminders } from '../store/reminderScheduler';
import { clearAllData, exportAllData } from '../store/userData';
import { colors, gradients, spacing, typography } from '../theme';

type EditingRow = LengthKind | null;

export default function SettingsScreen() {
  const today = useTodayStatus();
  const setSettings = useCycleStore((s) => s.setSettings);
  const [editing, setEditing] = useState<EditingRow>(null);
  const [exportError, setExportError] = useState(false);
  const deleteSheet = useRef<BottomSheetModal>(null);
  const stormSheet = useRef<BottomSheetModal>(null);
  // Bumped on each opening, so the storm form starts again from the saved dates.
  const [stormFormKey, setStormFormKey] = useState(0);

  // RootNavigator only shows MainTabs once onboarding has set settings + a current cycle.
  if (!today) return null;
  const { settings, currentCycle, history, averages, todayISO } = today;

  const cyclesLearnedFrom = getCycleLengths(history, currentCycle.periodStartDate).length;
  const stormsLearnedFrom = getPeriodLengths(history).length;
  // Once enough storms are recorded, the forecast uses the learned lengths, so they're shown read-only.
  // The storm length stays editable if no storm end was ever confirmed (it still uses the estimate).
  const cycleLearned = averages.isFromHistory;
  const stormLearned = averages.isFromHistory && stormsLearnedFrom > 0;

  const toggle = (row: Exclude<EditingRow, null>) => {
    setEditing(editing === row ? null : row);
  };

  const changeLength = (kind: LengthKind, delta: number) => {
    const key = kind === 'storm' ? 'averagePeriodLength' : 'averageCycleLength';
    setSettings({ ...settings, [key]: clampLength(kind, settings[key] + delta) });
  };

  const runExport = async () => {
    setExportError(false);
    try {
      await exportAllData();
    } catch {
      setExportError(true);
    }
  };

  const openStorm = () => {
    setEditing(null);
    setStormFormKey((key) => key + 1);
    stormSheet.current?.present();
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
              {today.seasonName} · {today.phaseLabel} · Day {getCycleDayNumber(currentCycle.periodStartDate, todayISO)}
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
              onPress={openStorm}
            />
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

        {notificationsSupported && <RemindersSection todayISO={todayISO} />}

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

        {__DEV__ && notificationsSupported && <ReminderDevTools />}
        {__DEV__ && <JournalDevTools />}
        {__DEV__ && <IconGallery />}
        {__DEV__ && <SkyGallery />}
      </ScrollScreen>

      <SheetModal sheetRef={stormSheet}>
        <StormForm
          key={stormFormKey}
          index={history.length}
          todayISO={todayISO}
          onClose={() => stormSheet.current?.dismiss()}
          onCancel={() => stormSheet.current?.dismiss()}
        />
      </SheetModal>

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

const STORM_REMINDER_ROWS: { kind: ReminderKind; label: string; note: string }[] = [
  { kind: 'stormComing', label: 'Storm coming', note: '2 days and 1 day before, in the evening' },
  { kind: 'stormLate', label: 'Storm running late', note: 'If your storm hasn’t come by the end of its window' },
  { kind: 'stormStillLogged', label: 'Has your storm stopped?', note: 'A morning check if your storm runs longer than usual' },
];

type JournalEditing = 'frequency' | 'time' | null;

// Each reminder has its own switch. The first one switched on asks the phone for permission; if
// it's refused, the switch stays off and a row leads to the phone's settings. While the phone
// blocks notifications every switch shows off, but the choices are kept: allowed again, the
// switches that were on come back on.
function RemindersSection({ todayISO }: { todayISO: string }) {
  const reminders = usePrefsStore((s) => s.reminders);
  const setReminderEnabled = usePrefsStore((s) => s.setReminderEnabled);
  const setJournalTime = usePrefsStore((s) => s.setJournalTime);
  const setJournalFrequency = usePrefsStore((s) => s.setJournalFrequency);
  const [permission, setPermission] = useState<NotificationPermission | null>(null);
  const [refused, setRefused] = useState(false);
  const [journalEditing, setJournalEditing] = useState<JournalEditing>(null);
  const editJournal = (row: Exclude<JournalEditing, null>) => setJournalEditing(journalEditing === row ? null : row);

  // Checked again on coming back to the app: notifications may have been allowed in the phone's settings.
  useEffect(() => {
    const refresh = () => getNotificationPermission().then(setPermission);
    refresh();
    const subscription = AppState.addEventListener('change', (state) => state === 'active' && refresh());
    return () => subscription.remove();
  }, []);

  const switchReminder = async (kind: ReminderKind, on: boolean) => {
    if (!on) {
      setReminderEnabled(kind, false, todayISO);
      return;
    }
    const result = await requestNotificationPermission();
    setPermission(result);
    setRefused(result !== 'granted');
    if (result === 'granted') setReminderEnabled(kind, true, todayISO);
  };

  const blocked = permission !== null && permission !== 'granted';
  const isOn = (kind: ReminderKind) => reminders.enabled[kind] && !blocked;
  const anyOn = Object.values(reminders.enabled).some(Boolean);
  const showBlocked = blocked && (anyOn || refused);
  const { journalTime, journalEvery } = reminders;
  const reminderToggle = (kind: ReminderKind, label: string) => (
    <Toggle label={label} value={isOn(kind)} onChange={(on) => switchReminder(kind, on)} />
  );

  return (
    <View style={styles.section}>
      <SectionHeader label="Reminders" inset />
      <Card>
        {STORM_REMINDER_ROWS.map(({ kind, label, note }) => (
          <View key={kind}>
            <Row label={label} note={note} right={reminderToggle(kind, label)} />
            <Divider />
          </View>
        ))}
        <Row label="Journal" note="A quiet moment to write down your inner weather" right={reminderToggle('journal', 'Journal')} />
        {isOn('journal') && (
          <>
            <Divider />
            <Row label="How often" value={journalFrequencyLabel(journalEvery)} onPress={() => editJournal('frequency')} />
            {journalEditing === 'frequency' && (
              <View style={styles.choices}>
                {JOURNAL_FREQUENCIES.map((every: JournalFrequency) => (
                  <PressableScale
                    key={every}
                    onPress={() => setJournalFrequency(every, todayISO)}
                    accessibilityRole="button"
                    accessibilityState={{ selected: every === journalEvery }}
                  >
                    <Chip label={journalFrequencyLabel(every)} background={colors.divider} selected={every === journalEvery} />
                  </PressableScale>
                ))}
              </View>
            )}
            <Divider />
            <Row label="Time" value={formatReminderTime(journalTime)} onPress={() => editJournal('time')} />
            {journalEditing === 'time' && (
              <Stepper
                value={formatReminderTime(journalTime)}
                onMinus={() => setJournalTime(shiftJournalTime(journalTime, -1))}
                onPlus={() => setJournalTime(shiftJournalTime(journalTime, 1))}
                minusDisabled={isJournalTimeAtBound(journalTime, 'earliest')}
                plusDisabled={isJournalTimeAtBound(journalTime, 'latest')}
                minusLabel="Half an hour earlier"
                plusLabel="Half an hour later"
              />
            )}
          </>
        )}
        {showBlocked && (
          <>
            <Divider />
            <Row
              label="Notifications are off for Orage"
              note="Allow them in your phone’s settings"
              labelColor={colors.caution}
              onPress={() => openNotificationSettings()}
            />
          </>
        )}
      </Card>
    </View>
  );
}

// Dev builds only: every reminder sent a few seconds apart, and the list of what's booked.
function ReminderDevTools() {
  const [scheduled, setScheduled] = useState<ScheduledReminder[] | null>(null);
  const [sent, setSent] = useState(false);

  const send = async () => {
    await requestNotificationPermission();
    await sendTestReminders();
    setSent(true);
  };
  const toggleList = async () => setScheduled(scheduled ? null : await getScheduledReminders());

  return (
    <View style={styles.section}>
      <SectionHeader label="Reminders (dev)" inset />
      <Card>
        <Row
          label="Send test reminders"
          note={sent ? 'Five on their way, 5 seconds apart' : 'Each reminder, 5 seconds apart'}
          onPress={send}
        />
        <Divider />
        <Row
          label="Planned reminders"
          value={scheduled ? `${scheduled.length}` : undefined}
          onPress={toggleList}
        />
        {scheduled?.map((reminder) => (
          <View key={reminder.id}>
            <Divider />
            <Row label={reminder.title} note={reminder.at ? reminder.at.toLocaleString() : 'No date'} />
          </View>
        ))}
      </Card>
    </View>
  );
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
  const todayISO = useTodayISO();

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
  choices: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, paddingHorizontal: spacing.lg, paddingBottom: spacing.lg },
  secondary: { color: colors.textSecondary },
  version: { textAlign: 'center' },
});
