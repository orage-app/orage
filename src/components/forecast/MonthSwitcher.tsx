import { StyleSheet, Text, View } from 'react-native';
import { formatMonthName, formatMonthShort, formatMonthYear, MonthKey } from '../../domain/dateMath';
import { t } from '../../i18n';
import { colors, maxFontScale, radii, sizes, spacing, typography } from '../../theme';
import Icon from '../Icon';
import { PressableScale } from '../ui';

interface MonthSwitcherProps {
  shown: MonthKey;
  previous?: MonthKey; // undefined past the earliest month
  next?: MonthKey;
  onChange: (month: MonthKey, direction: -1 | 1) => void;
}

const shortName = ({ month }: MonthKey) => formatMonthShort(month);

// "← May   [June 2025]   July →". The way back to this month is the screen's "Today" pill.
export default function MonthSwitcher({ shown, previous, next, onChange }: MonthSwitcherProps) {
  const go = (month: MonthKey | undefined, direction: -1 | 1) => {
    if (!month) return;
    onChange(month, direction);
  };

  return (
    <View style={styles.track}>
      <PressableScale
        style={styles.side}
        disabled={!previous}
        onPress={() => go(previous, -1)}
        accessibilityRole="button"
        accessibilityLabel={previous ? t('calendar.previousMonthNamed', { month: formatMonthName(previous.month) }) : undefined}
      >
        {previous && (
          <>
            <Icon name="arrow-left" size={sizes.iconSm} color={colors.textSecondary} />
            <Text style={[typography.body, styles.sideText]} maxFontSizeMultiplier={maxFontScale.pill}>
              {shortName(previous)}
            </Text>
          </>
        )}
      </PressableScale>

      <View style={styles.current} accessibilityRole="header">
        <Text style={typography.bodyStrong} maxFontSizeMultiplier={maxFontScale.pill}>
          {formatMonthYear(shown.month, shown.year)}
        </Text>
      </View>

      <PressableScale
        style={[styles.side, styles.sideRight]}
        disabled={!next}
        onPress={() => go(next, 1)}
        accessibilityRole="button"
        accessibilityLabel={next ? t('calendar.nextMonthNamed', { month: formatMonthName(next.month) }) : undefined}
      >
        {next && (
          <>
            <Text style={[typography.body, styles.sideText]} maxFontSizeMultiplier={maxFontScale.pill}>
              {shortName(next)}
            </Text>
            <Icon name="arrow-right" size={sizes.iconSm} color={colors.textSecondary} />
          </>
        )}
      </PressableScale>
    </View>
  );
}

const styles = StyleSheet.create({
  track: {
    flexDirection: 'row',
    alignItems: 'center',
    height: sizes.monthSwitcherHeight,
    padding: sizes.segmentPadding,
    borderRadius: radii.pill,
    backgroundColor: colors.surfaceTranslucent,
  },
  side: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: spacing.xs + spacing.xs / 2, paddingHorizontal: spacing.lg },
  sideRight: { justifyContent: 'flex-end' },
  sideText: { color: colors.textSecondary },
  current: {
    alignSelf: 'stretch',
    justifyContent: 'center',
    paddingHorizontal: spacing.xxl + spacing.sm,
    borderRadius: radii.pill,
    backgroundColor: colors.surfaceSolid,
  },
});
