import { ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { formatMonthDay } from '../../domain/dateMath';
import { CurrentCycleSummary, PassedCycle } from '../../domain/forecast';
import { colors, sizes, spacing, typography } from '../../theme';
import Icon from '../Icon';
import { Badge, PressableScale } from '../ui';

// Shown while no storm has passed yet (Home's card and the Your cycles sheet).
export const NO_PASSED_CYCLES = 'Past storms will gather here once you’ve lived through a few.';

function plural(count: number, unit: string): string {
  return `${count} ${unit}${count === 1 ? '' : 's'}`;
}

interface LayoutProps {
  title: string;
  detail: string;
  badge?: ReactNode;
  onPress?: () => void; // opens the storm to change its days or delete it
}

function Layout({ title, detail, badge, onPress }: LayoutProps) {
  const content = (
    <>
      <Icon name="cloud-lightning" />
      <View style={styles.text}>
        <Text style={[typography.body, styles.title]}>{title}</Text>
        <Text style={[typography.label, styles.detail]}>{detail}</Text>
      </View>
      {badge}
      {onPress && <Icon name="chevron-right" size={sizes.iconSm} color={colors.textTertiary} />}
    </>
  );
  const label = `${title}, ${detail}`;
  if (!onPress) {
    return (
      <View style={styles.row} accessible accessibilityLabel={label}>
        {content}
      </View>
    );
  }
  return (
    <PressableScale
      style={styles.row}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint="Opens this storm"
    >
      {content}
    </PressableScale>
  );
}

// A finished cycle: its storm window ("~" on an end that was never logged), length, and
// estimated sunny peak.
export function PassedCycleRow({ cycle, onPress }: { cycle: PassedCycle; onPress?: () => void }) {
  return (
    <Layout
      title={`${formatMonthDay(cycle.startDate)} – ${cycle.endLogged ? '' : '~'}${formatMonthDay(cycle.endDate)}`}
      detail={`${plural(cycle.stormDays, 'day')} · ${cycle.cycleLength}-day cycle`}
      badge={cycle.sunnyPeak && <Badge label={`~${formatMonthDay(cycle.sunnyPeak)}`} icon="sun" />}
      onPress={onPress}
    />
  );
}

// The cycle under way: open-ended while the storm lasts.
export function CurrentCycleRow({ cycle, onPress }: { cycle: CurrentCycleSummary; onPress?: () => void }) {
  const title = cycle.endDate
    ? `${formatMonthDay(cycle.startDate)} – ${formatMonthDay(cycle.endDate)}`
    : `${formatMonthDay(cycle.startDate)} –`;
  const detail = cycle.endDate ? `${plural(cycle.stormDays, 'day')} · Day ${cycle.cycleDay} now` : `Day ${cycle.stormDays} so far`;
  return (
    <Layout
      title={title}
      detail={detail}
      badge={<Badge label="Current" background={colors.badgeCurrent} />}
      onPress={onPress}
    />
  );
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
