import { ComponentType, useRef, useState } from 'react';
import { Linking, Platform, StyleSheet, Text, View } from 'react-native';
import { BottomSheetModal } from '@gorhom/bottom-sheet';
import { BottomTabNavigationProp } from '@react-navigation/bottom-tabs';
import { useNavigation } from '@react-navigation/native';
import appConfig from '../../app.json';
import { useRestoreFromFile } from '../components/backup/useRestoreFromFile';
import StormForm from '../components/home/StormForm';
import {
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
import { daysBetween, formatMonthDay, formatMonthDayYear, parseISODate } from '../domain/dateMath';
import {
  formatJournalTimeRow,
  formatReminderTime,
  isJournalTimeAtBound,
  JOURNAL_FREQUENCIES,
  journalFrequencyLabel,
  JournalFrequency,
  ReminderKind,
  STORM_REMINDER_ROWS,
  shiftJournalTime,
} from '../domain/reminders';
import { feedbackMailURL } from '../domain/feedback';
import { getEditableLengths, learnedNote, LengthKind, LENGTH_BOUNDS, stepLength, withLength } from '../domain/settings';
import { useReminderSwitches } from '../hooks/useReminderSwitches';
import { useTodayStatus } from '../hooks/useTodayStatus';
import { useCycleStore } from '../store/cycleStore';
import { notificationsSupported } from '../store/notifications';
import type { MainTabsParamList } from '../navigation/TabNavigator';
import { usePrefsStore } from '../store/prefsStore';
import { clearAllData, exportAllData } from '../store/userData';
import { colors, gradients, spacing, typography } from '../theme';
import NotificationsOffCard from '../components/NotificationsOffCard';
import { getLanguage, LANGUAGE_PREFS, LanguagePref, t, translate } from '../i18n';

type EditingRow = LengthKind | null;

// Dev builds only, and required only there: release builds drop the branch, so none of the dev
// tools ship in the release bundle.
// eslint-disable-next-line @typescript-eslint/no-require-imports -- a static import would ship them
const SettingsDevTools: ComponentType | null = __DEV__ ? require('../dev/SettingsDevTools').default : null;

export default function SettingsScreen() {
  const today = useTodayStatus();
  const setSettings = useCycleStore((s) => s.setSettings);
  const [editing, setEditing] = useState<EditingRow>(null);
  // Under Export my data: where the file went (Android saves it in a folder) or that it failed.
  const [exportNote, setExportNote] = useState<string>();
  const deleteSheet = useRef<BottomSheetModal>(null);
  const stormSheet = useRef<BottomSheetModal>(null);
  // Bumped on each opening, so the storm form starts again from the saved dates.
  const [stormFormKey, setStormFormKey] = useState(0);
  const navigation = useNavigation<BottomTabNavigationProp<MainTabsParamList, 'Settings'>>();
  // A restored backup opens on Home, like a fresh start.
  const restore = useRestoreFromFile(true, () => navigation.navigate('Home'));

  // RootNavigator only shows MainTabs once onboarding has set settings + a current cycle.
  if (!today) return null;
  const { settings, currentCycle, history, averages } = today;
  const todayISO = today.realTodayISO; // saves and dates go by the phone's today, never a dev preview day

  const cyclesLearnedFrom = getCycleLengths(history, currentCycle.periodStartDate).length;
  const stormsLearnedFrom = getPeriodLengths(history).length;
  // Once enough storms are recorded, the forecast uses the learned lengths, so they're shown read-only.
  const editable = getEditableLengths(averages.isFromHistory, stormsLearnedFrom);
  const cycleLearned = !editable.cycle;
  const stormLearned = !editable.storm;

  const toggle = (row: Exclude<EditingRow, null>) => {
    setEditing(editing === row ? null : row);
  };

  const changeLength = (kind: LengthKind, direction: 1 | -1) => {
    const days = kind === 'storm' ? settings.averagePeriodLength : settings.averageCycleLength;
    setSettings(withLength(settings, kind, stepLength(kind, days, direction)));
  };

  const runExport = async () => {
    setExportNote(undefined);
    try {
      const outcome = await exportAllData();
      if (outcome === 'saved') setExportNote(t('settings.exported'));
    } catch {
      setExportNote(t('settings.exportFailed'));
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

  return (
    <>
      <ScrollScreen gradient={gradients.settings} reveal statusBarBackdrop>
        <ScreenTitle title={t('settings.title')} />

        <Card>
          <View style={styles.statusRow}>
            <Text style={typography.bodyStrong}>
              {today.seasonName} · {today.phaseLabel} · {t('cycle.dayN', { day: today.cycleDayNumber })}
            </Text>
          </View>
        </Card>

        <View style={styles.section}>
          <SectionHeader label={t('settings.yourRhythm')} inset />
          <Card>
            <Row
              label={t('settings.lastStorm')}
              value={formatStartDate(currentCycle.periodStartDate, todayISO)}
              onPress={openStorm}
            />
            <Divider />
            <Row
              label={t('settings.stormLength')}
              value={t('cycles.days', { count: averages.periodLength })}
              note={stormLearned ? learnedNote(stormsLearnedFrom) : undefined}
              onPress={stormLearned ? undefined : () => toggle('storm')}
            />
            {editing === 'storm' && !stormLearned && (
              <Stepper
                value={t('cycles.days', { count: settings.averagePeriodLength })}
                onMinus={() => changeLength('storm', -1)}
                onPlus={() => changeLength('storm', 1)}
                minusDisabled={settings.averagePeriodLength <= LENGTH_BOUNDS.storm.min}
                plusDisabled={settings.averagePeriodLength >= LENGTH_BOUNDS.storm.max}
                minusLabel={t('settings.oneDayLess')}
                plusLabel={t('settings.oneDayMore')}
              />
            )}
            <Divider />
            <Row
              label={t('settings.daysBetween')}
              value={settings.cycleVaries && !cycleLearned ? t('lengths.varies') : t('cycles.days', { count: averages.cycleLength })}
              note={cycleLearned ? learnedNote(cyclesLearnedFrom) : undefined}
              onPress={cycleLearned ? undefined : () => toggle('cycle')}
            />
            {editing === 'cycle' && !cycleLearned && (
              <Stepper
                value={settings.cycleVaries ? t('lengths.varies') : t('cycles.days', { count: settings.averageCycleLength })}
                onMinus={() => changeLength('cycle', -1)}
                onPlus={() => changeLength('cycle', 1)}
                minusDisabled={settings.averageCycleLength <= LENGTH_BOUNDS.cycle.min}
                plusDisabled={settings.averageCycleLength >= LENGTH_BOUNDS.cycle.max}
                minusLabel={t('lengths.fewer')}
                plusLabel={t('lengths.more')}
              />
            )}
            {editing === 'cycle' && !cycleLearned && (
              <View style={styles.varies}>
                <Button variant="link" label={t('lengths.variesALot')} onPress={() => setSettings({ ...settings, cycleVaries: true })} />
              </View>
            )}
          </Card>
        </View>

        {notificationsSupported && <RemindersSection todayISO={todayISO} />}

        <LanguageSection />

        <View style={styles.section}>
          <SectionHeader label={t('settings.yourData')} inset />
          <Card>
            <Row
              label={t('settings.export')}
              note={exportNote}
              onPress={runExport}
            />
            <Divider />
            <Row label={t('backup.restoreFromFile')} onPress={restore.choose} />
            <Divider />
            <Row
              label={t('settings.deleteData')}
              labelColor={colors.caution}
              onPress={() => deleteSheet.current?.present()}
            />
          </Card>
        </View>

        <FeedbackCard />

        <Text style={[typography.caption, styles.version]}>{t('settings.version', { version: appConfig.expo.version })}</Text>

        {SettingsDevTools && <SettingsDevTools />}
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

      {restore.sheet}

      <SheetModal sheetRef={deleteSheet}>
        <Text style={typography.cardTitle}>{t('settings.delete.title')}</Text>
        <Text style={[typography.body, styles.secondary]}>{t('settings.delete.body')}</Text>
        <Button label={t('settings.deleteData')} variant="secondary" color={colors.caution} onPress={deleteEverything} />
        <Button label={t('backup.keepData')} variant="link" onPress={() => deleteSheet.current?.dismiss()} />
      </SheetModal>
    </>
  );
}

// "Today", "Yesterday", "Sep 20", or "Sep 20, 2025" in another year
function formatStartDate(dateISO: string, todayISO: string): string {
  const daysAgo = daysBetween(dateISO, todayISO);
  if (daysAgo === 0) return t('date.today');
  if (daysAgo === 1) return t('date.yesterday');
  return parseISODate(dateISO).getUTCFullYear() === parseISODate(todayISO).getUTCFullYear()
    ? formatMonthDay(dateISO)
    : formatMonthDayYear(dateISO);
}

// « Automatique » (the phone's language, the default), or a language named in itself. A pick
// rebuilds every screen in it at once (RootNavigator) and rebooks the reminders.
function LanguageSection() {
  const language = usePrefsStore((s) => s.language);
  const setLanguage = usePrefsStore((s) => s.setLanguage);
  const label = (pref: LanguagePref) => (pref === 'auto' ? t('settings.languageAuto') : translate(pref, 'language.name'));

  return (
    <View style={styles.section}>
      <SectionHeader label={t('settings.language')} inset />
      <Card>
        <View style={[styles.choices, styles.languageChoices]}>
          {LANGUAGE_PREFS.map((pref) => (
            <PressableScale
              key={pref}
              onPress={() => setLanguage(pref)}
              accessibilityRole="button"
              accessibilityLabel={label(pref)}
              accessibilityState={{ selected: pref === language }}
            >
              <Chip label={label(pref)} background={colors.divider} selected={pref === language} />
            </PressableScale>
          ))}
        </View>
        <Text style={[typography.label, styles.languageNote]}>{t('settings.languageNote')}</Text>
      </Card>
    </View>
  );
}

// Send feedback: opens an email to hello@orage.app in the phone's email app, with the build named in
// it (domain/feedback.ts). With no email app, the note gives the address instead.
function FeedbackCard() {
  const [noMailApp, setNoMailApp] = useState(false);
  const send = async () => {
    const url = feedbackMailURL({
      version: appConfig.expo.version,
      build: Platform.OS === 'ios' ? appConfig.expo.ios.buildNumber : String(appConfig.expo.android.versionCode),
      os: Platform.OS === 'ios' ? 'ios' : 'android',
      osVersion: Platform.OS === 'android' ? String(Platform.constants.Release) : String(Platform.Version),
      languageName: translate(getLanguage(), 'language.name'),
    });
    try {
      await Linking.openURL(url);
      setNoMailApp(false);
    } catch {
      setNoMailApp(true);
    }
  };

  return (
    <Card>
      <Row
        label={t('settings.feedback')}
        note={noMailApp ? t('settings.feedbackNoMail') : t('settings.feedbackNote')}
        onPress={send}
      />
    </Card>
  );
}

type JournalEditing = 'frequency' | 'time' | null;

// Each reminder has its own switch (useReminderSwitches: the phone's permission, kept choices).
// While notifications are off for Orage, a card above the switches says so and opens the phone's
// settings.
function RemindersSection({ todayISO }: { todayISO: string }) {
  const reminders = usePrefsStore((s) => s.reminders);
  const setJournalTime = usePrefsStore((s) => s.setJournalTime);
  const setJournalFrequency = usePrefsStore((s) => s.setJournalFrequency);
  const { isOn, switchReminder, showBlocked, openSettings } = useReminderSwitches(todayISO);
  const [journalEditing, setJournalEditing] = useState<JournalEditing>(null);
  const editJournal = (row: Exclude<JournalEditing, null>) => setJournalEditing(journalEditing === row ? null : row);

  const { journalTime, journalEvery } = reminders;
  const reminderToggle = (kind: ReminderKind, label: string) => (
    <Toggle label={label} value={isOn(kind)} onChange={(on) => switchReminder(kind, on)} />
  );

  return (
    <View style={styles.section}>
      <SectionHeader label={t('settings.reminders')} inset />
      {showBlocked && <NotificationsOffCard openSettings={openSettings} />}
      <Card>
        {STORM_REMINDER_ROWS.map(({ kind, label, note }) => (
          <View key={kind}>
            <Row label={label} note={note} right={reminderToggle(kind, label)} />
            <Divider />
          </View>
        ))}
        <Row
          label={t('settings.journal')}
          note={t('settings.journalNote')}
          right={reminderToggle('journal', t('settings.journal'))}
        />
        {isOn('journal') && (
          <>
            <Divider />
            <Row label={t('settings.howOften')} value={journalFrequencyLabel(journalEvery)} onPress={() => editJournal('frequency')} />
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
            <Row label={t('settings.time')} value={formatJournalTimeRow(journalTime)} onPress={() => editJournal('time')} />
            {journalEditing === 'time' && (
              <Stepper
                value={formatReminderTime(journalTime)}
                onMinus={() => setJournalTime(shiftJournalTime(journalTime, -1))}
                onPlus={() => setJournalTime(shiftJournalTime(journalTime, 1))}
                minusDisabled={isJournalTimeAtBound(journalTime, 'earliest')}
                plusDisabled={isJournalTimeAtBound(journalTime, 'latest')}
                minusLabel={t('settings.halfHourEarlier')}
                plusLabel={t('settings.halfHourLater')}
              />
            )}
          </>
        )}
      </Card>
    </View>
  );
}

// The "Notifications are off" card sits above the switches, so it's seen first (TEST_FINDINGS P8:
// a caution row under the card was easy to miss).

const styles = StyleSheet.create({
  statusRow: { padding: spacing.lg },
  section: { gap: spacing.md },
  choices: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, paddingHorizontal: spacing.lg, paddingBottom: spacing.lg },
  secondary: { color: colors.textSecondary },
  languageChoices: { paddingTop: spacing.lg, paddingBottom: spacing.md },
  languageNote: { paddingHorizontal: spacing.lg, paddingBottom: spacing.lg },
  // "It varies a lot", a plain link centred under the cycle's stepper (TEST_FINDINGS P2).
  varies: { paddingBottom: spacing.lg },
  version: { textAlign: 'center' },
});
