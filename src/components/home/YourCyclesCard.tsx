import { StyleSheet, Text, View } from 'react-native';
import { CurrentCycleSummary, PassedCycle } from '../../domain/forecast';
import { colors, spacing, typography } from '../../theme';
import { CurrentCycleRow, PassedCycleRow } from '../cycles/CycleRow';
import { Card, Divider, PressableScale } from '../ui';
import { t } from '../../i18n';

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
        <Text style={[typography.label, styles.label]}>{t('cycles.title')}</Text>
        <PressableScale
          onPress={() => onOpen()}
          hitSlop={spacing.sm}
          accessibilityRole="button"
          accessibilityLabel={t('home.seeAllCycles')}
        >
          <Text style={[typography.body, styles.seeAllText]}>{t('home.seeAll')}</Text>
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
      {passed.length === 0 && <Text style={[typography.label, styles.empty]}>{t('cycles.noneYet')}</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  group: { gap: spacing.md },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  label: { fontSize: typography.body.fontSize },
  seeAllText: { fontFamily: typography.label.fontFamily, color: colors.textSecondary },
  empty: { textAlign: 'center', paddingHorizontal: spacing.lg },
});
