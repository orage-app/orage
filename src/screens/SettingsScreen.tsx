import { Pressable, StyleSheet, Text, View } from 'react-native';
import { toISODate } from '../domain/dateMath';
import { buildSampleJournal, SAMPLE_DAYS } from '../dev/journalSeed';
import { useCycleStore } from '../store/cycleStore';
import { useLogStore } from '../store/logStore';
import { colors, radii, spacing, typography } from '../theme';

export default function SettingsScreen() {
  const clearAll = useCycleStore((state) => state.clearAll);

  return (
    <View style={styles.container}>
      <Text style={typography.cardTitle}>Settings</Text>
      {/* Temporary dev affordance until Phase 12 builds the real "clear local data" action */}
      <DevButton label="Reset onboarding (dev)" onPress={clearAll} />
      {__DEV__ && <JournalDevTools />}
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
  container: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: spacing.lg },
  devTools: { alignItems: 'center', gap: spacing.sm, marginTop: spacing.xxl },
  devButton: {
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.lg,
    backgroundColor: colors.divider,
    borderRadius: radii.pill,
  },
  pressed: { opacity: 0.6 },
});
