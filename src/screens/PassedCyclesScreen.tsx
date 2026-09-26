import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { CurrentCycleRow, PassedCycleRow } from '../components/cycles/CycleRow';
import { Card, Divider, EmptyState } from '../components/ui';
import { toISODate } from '../domain/dateMath';
import { getCurrentCycleSummary, getPassedCycles } from '../domain/forecast';
import { useCycleStore } from '../store/cycleStore';
import { colors, sizes, spacing, typography } from '../theme';

// Native bottom sheet from Home's "See all": every cycle, newest first.
export default function PassedCyclesScreen() {
  const insets = useSafeAreaInsets();
  const settings = useCycleStore((s) => s.settings);
  const currentCycle = useCycleStore((s) => s.currentCycle);
  const history = useCycleStore((s) => s.history);
  if (!settings || !currentCycle) return null;

  const passed = getPassedCycles(settings, currentCycle, history);

  return (
    <View style={styles.sheet}>
      <ScrollView
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + spacing.section }]}
        nestedScrollEnabled
      >
        <Text style={[typography.label, styles.title]} accessibilityRole="header">
          Passed cycles
        </Text>
        <Card>
          <CurrentCycleRow cycle={getCurrentCycleSummary(currentCycle, toISODate(new Date()))} />
          {passed.map((cycle) => (
            <View key={cycle.startDate}>
              <Divider inset={false} />
              <PassedCycleRow cycle={cycle} />
            </View>
          ))}
        </Card>
        {passed.length === 0 && <EmptyState text="Past storms will gather here once you've lived through a few." />}
        {passed.length > 0 && (
          <Text style={[typography.label, styles.note]}>Sunny peak dates are estimated from each cycle's length.</Text>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  sheet: { flex: 1, backgroundColor: colors.sheetTint },
  content: { gap: spacing.md, paddingHorizontal: sizes.screenGutter, paddingTop: spacing.xxl + spacing.sm },
  title: { fontSize: typography.body.fontSize },
  note: { textAlign: 'center', paddingHorizontal: spacing.lg },
});
