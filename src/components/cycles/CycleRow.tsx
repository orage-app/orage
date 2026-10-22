import { ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { formatMonthDay } from '../../domain/dateMath';
import { CurrentCycleSummary, PassedCycle } from '../../domain/forecast';
import { colors, sizes, spacing, typography } from '../../theme';
import Icon from '../Icon';
import { Badge, PressableScale } from '../ui';
import { t } from '../../i18n';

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
      accessibilityHint={t('cycles.opensStorm')}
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
      title={t('date.range', { from: formatMonthDay(cycle.startDate), to: `${cycle.endLogged ? '' : '~'}${formatMonthDay(cycle.endDate)}` })}
      detail={`${t('cycles.days', { count: cycle.stormDays })} · ${t('cycles.cycleLength', { count: cycle.cycleLength })}`}
      badge={cycle.sunnyPeak && <Badge label={`~${formatMonthDay(cycle.sunnyPeak)}`} icon="sun" />}
      onPress={onPress}
    />
  );
}

// The cycle under way: open-ended while the storm lasts.
export function CurrentCycleRow({ cycle, onPress }: { cycle: CurrentCycleSummary; onPress?: () => void }) {
  const title = cycle.endDate
    ? t('date.range', { from: formatMonthDay(cycle.startDate), to: formatMonthDay(cycle.endDate) })
    : t('date.openRange', { from: formatMonthDay(cycle.startDate) });
  const detail = cycle.endDate
    ? `${t('cycles.days', { count: cycle.stormDays })} · ${t('cycles.dayNow', { day: cycle.cycleDay })}`
    : t('cycles.daySoFar', { day: cycle.stormDays });
  return (
    <Layout
      title={title}
      detail={detail}
      badge={<Badge label={t('cycles.current')} background={colors.badgeCurrent} />}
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
