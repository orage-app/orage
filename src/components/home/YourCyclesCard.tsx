import { StyleSheet, Text, View } from 'react-native';
import { CurrentCycleSummary, PassedCycle } from '../../domain/forecast';
import { colors, sizes, spacing, typography } from '../../theme';
import { CurrentCycleRow, NO_PASSED_CYCLES, PassedCycleRow } from '../cycles/CycleRow';
import Icon from '../Icon';
import { Card, Divider, PressableScale } from '../ui';

const SHOWN_ON_HOME = 2; // latest passed cycles under the current one

interface YourCyclesCardProps {
  current: CurrentCycleSummary;
  passed: PassedCycle[]; // newest first
  onOpen: (storm?: number) => void; // the Your cycles sheet, on a storm (index, oldest first) or the list
}

// Your pattern at a glance: the cycle under way and the last two. "See all" opens the full list,
// a row opens its storm there to change it.
export default function YourCyclesCard({ current, passed, onOpen }: YourCyclesCardProps) {
  return (
    <View style={styles.group}>
      <View style={styles.header}>
        <Text style={[typography.label, styles.label]}>Your cycles</Text>
        <PressableScale
          style={styles.seeAll}
          onPress={() => onOpen()}
          hitSlop={spacing.sm}
          accessibilityRole="button"
          accessibilityLabel="See all your cycles"
        >
          <Text style={[typography.body, styles.seeAllText]}>See all</Text>
          <Icon name="chevron-right" size={sizes.iconSm} color={colors.textSecondary} />
        </PressableScale>
      </View>
      <Card>
        <CurrentCycleRow cycle={current} onPress={() => onOpen(passed.length)} />
        {passed.slice(0, SHOWN_ON_HOME).map((cycle, i) => (
          <View key={cycle.startDate}>
            <Divider inset={false} />
            <PassedCycleRow cycle={cycle} onPress={() => onOpen(passed.length - 1 - i)} />
          </View>
        ))}
      </Card>
      {passed.length === 0 && <Text style={[typography.label, styles.empty]}>{NO_PASSED_CYCLES}</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  group: { gap: spacing.md },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  label: { fontSize: typography.body.fontSize },
  seeAll: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs / 2 },
  seeAllText: { fontFamily: typography.label.fontFamily, color: colors.textSecondary },
  empty: { textAlign: 'center', paddingHorizontal: spacing.lg },
});
