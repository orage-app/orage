import { ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { formatMonthDay } from '../../domain/dateMath';
import { CurrentCycleSummary, PassedCycle } from '../../domain/forecast';
import { colors, sizes, spacing, typography } from '../../theme';
import Icon from '../Icon';
import { Badge } from '../ui';

// Shown while no storm has passed yet (Home's card and the "See all" sheet).
export const NO_PASSED_CYCLES = "Past storms will gather here once you've lived through a few.";

function plural(count: number, unit: string): string {
  return `${count} ${unit}${count === 1 ? '' : 's'}`;
}

function Layout({ title, detail, badge }: { title: string; detail: string; badge?: ReactNode }) {
  return (
    <View style={styles.row} accessible accessibilityLabel={`${title}, ${detail}`}>
      <Icon name="cloud-lightning" />
      <View style={styles.text}>
        <Text style={[typography.body, styles.title]}>{title}</Text>
        <Text style={[typography.body, styles.detail]}>{detail}</Text>
      </View>
      {badge}
    </View>
  );
}

// A finished cycle: its storm window, length, and estimated sunny peak.
export function PassedCycleRow({ cycle }: { cycle: PassedCycle }) {
  return (
    <Layout
      title={`${formatMonthDay(cycle.startDate)} – ${formatMonthDay(cycle.endDate)}`}
      detail={`${plural(cycle.stormDays, 'day')} · ${cycle.cycleLength}-day cycle`}
      badge={cycle.sunnyPeak && <Badge label={`~${formatMonthDay(cycle.sunnyPeak)}`} icon="sun" />}
    />
  );
}

// The cycle under way: open-ended while the storm lasts.
export function CurrentCycleRow({ cycle }: { cycle: CurrentCycleSummary }) {
  const title = cycle.endDate
    ? `${formatMonthDay(cycle.startDate)} – ${formatMonthDay(cycle.endDate)}`
    : `${formatMonthDay(cycle.startDate)} –`;
  const detail = cycle.endDate ? `${plural(cycle.stormDays, 'day')} · Day ${cycle.cycleDay} now` : `Day ${cycle.stormDays} so far`;
  return <Layout title={title} detail={detail} badge={<Badge label="Current" background={colors.badgeCurrent} />} />;
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.lg,
    minHeight: sizes.passedRowHeight,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.lg,
  },
  text: { flex: 1 },
  title: { fontFamily: typography.label.fontFamily },
  detail: { color: colors.textTertiary },
});
