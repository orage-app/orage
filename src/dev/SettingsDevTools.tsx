import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Card, Divider, Row, SectionHeader } from '../components/ui';
import { useTodayISO } from '../hooks/useTodayISO';
import { useCycleStore } from '../store/cycleStore';
import { useLogStore } from '../store/logStore';
import { notificationsSupported, requestNotificationPermission } from '../store/notifications';
import { getScheduledReminders, ScheduledReminder, sendTestReminders } from '../store/reminderScheduler';
import { spacing } from '../theme';
import IconGallery from './IconGallery';
import { buildSampleJournal, SAMPLE_DAYS } from './journalSeed';
import SkyGallery from './SkyGallery';

// The dev rows under Settings (dev builds only: SettingsScreen requires this file under __DEV__).
export default function SettingsDevTools() {
  return (
    <>
      {notificationsSupported && <ReminderDevTools />}
      <JournalDevTools />
      <IconGallery />
      <SkyGallery />
    </>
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
  section: { gap: spacing.md },
});
