import { StyleSheet, Text, View } from 'react-native';
import { BottomSheetScrollView } from '@gorhom/bottom-sheet';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { CurrentCycleRow, PassedCycleRow } from '../components/cycles/CycleRow';
import { Card, Divider, EmptyState, SheetScreen } from '../components/ui';
import { toISODate } from '../domain/dateMath';
import { getCurrentCycleSummary, getPassedCycles } from '../domain/forecast';
import { useCycleStore } from '../store/cycleStore';
import { colors, sizes, spacing, typography } from '../theme';

// Bottom sheet from Home's "See all": every cycle, newest first. Opens at about half height.
export default function PassedCyclesScreen() {
  const insets = useSafeAreaInsets();
  const settings = useCycleStore((s) => s.settings);
  const currentCycle = useCycleStore((s) => s.currentCycle);
  const history = useCycleStore((s) => s.history);
  if (!settings || !currentCycle) return null;

  const passed = getPassedCycles(settings, currentCycle, history);

  return (
    <SheetScreen snapPoints={['55%', '94%']}>
      <BottomSheetScrollView contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + spacing.section }]}>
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
      </BottomSheetScrollView>
    </SheetScreen>
  );
}

const styles = StyleSheet.create({
  content: { gap: spacing.md, paddingHorizontal: sizes.screenGutter, paddingTop: spacing.sm },
  title: { fontSize: typography.body.fontSize },
  note: { textAlign: 'center', paddingHorizontal: spacing.lg },
});
