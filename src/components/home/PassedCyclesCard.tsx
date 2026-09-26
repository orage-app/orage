import { StyleSheet, Text, View } from 'react-native';
import { CurrentCycleSummary, PassedCycle } from '../../domain/forecast';
import { colors, sizes, spacing, typography } from '../../theme';
import { CurrentCycleRow, PassedCycleRow } from '../cycles/CycleRow';
import Icon from '../Icon';
import { Card, Divider, PressableScale } from '../ui';

const SHOWN_ON_HOME = 2; // latest passed cycles under the current one

interface PassedCyclesCardProps {
  current: CurrentCycleSummary;
  passed: PassedCycle[];
  onSeeAll: () => void;
}

// Your pattern at a glance: the cycle under way and the last two, "See all" opens the full list.
export default function PassedCyclesCard({ current, passed, onSeeAll }: PassedCyclesCardProps) {
  return (
    <View style={styles.group}>
      <View style={styles.header}>
        <Text style={[typography.label, styles.label]}>Passed cycles</Text>
        {passed.length > 0 && (
          <PressableScale style={styles.seeAll} onPress={onSeeAll} hitSlop={spacing.sm} accessibilityRole="button">
            <Text style={[typography.body, styles.seeAllText]}>See all</Text>
            <Icon name="chevron-right" size={sizes.iconSm} color={colors.textSecondary} />
          </PressableScale>
        )}
      </View>
      <Card>
        <CurrentCycleRow cycle={current} />
        {passed.slice(0, SHOWN_ON_HOME).map((cycle) => (
          <View key={cycle.startDate}>
            <Divider inset={false} />
            <PassedCycleRow cycle={cycle} />
          </View>
        ))}
      </Card>
    </View>
  );
}

const styles = StyleSheet.create({
  group: { gap: spacing.md },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  label: { fontSize: typography.body.fontSize },
  seeAll: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs / 2 },
  seeAllText: { fontFamily: typography.label.fontFamily, color: colors.textSecondary },
});
