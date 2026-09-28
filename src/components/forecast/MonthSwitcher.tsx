import { StyleSheet, Text, View } from 'react-native';
import { MONTH_NAMES } from '../../domain/dateMath';
import { colors, maxFontScale, radii, sizes, spacing, typography } from '../../theme';
import Icon from '../Icon';
import { PressableScale } from '../ui';

export interface MonthKey {
  year: number;
  month: number; // 1-12
}

interface MonthSwitcherProps {
  shown: MonthKey;
  previous?: MonthKey; // undefined past the earliest month
  next?: MonthKey;
  isCurrent: boolean;
  onChange: (month: MonthKey, direction: -1 | 1) => void;
  onToday: () => void;
}

const shortName = ({ month }: MonthKey) => MONTH_NAMES[month - 1].slice(0, 3);

// "← May   [June 2025]   July →". Tapping the middle pill comes back to this month.
export default function MonthSwitcher({ shown, previous, next, isCurrent, onChange, onToday }: MonthSwitcherProps) {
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
        accessibilityLabel={previous ? `Previous month, ${MONTH_NAMES[previous.month - 1]}` : undefined}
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

      <PressableScale
        style={styles.current}
        disabled={isCurrent}
        onPress={onToday}
        accessibilityRole="button"
        accessibilityLabel={`${MONTH_NAMES[shown.month - 1]} ${shown.year}${isCurrent ? '' : ', back to this month'}`}
      >
        <Text style={typography.bodyStrong} maxFontSizeMultiplier={maxFontScale.pill}>
          {MONTH_NAMES[shown.month - 1]} {shown.year}
        </Text>
      </PressableScale>

      <PressableScale
        style={[styles.side, styles.sideRight]}
        disabled={!next}
        onPress={() => go(next, 1)}
        accessibilityRole="button"
        accessibilityLabel={next ? `Next month, ${MONTH_NAMES[next.month - 1]}` : undefined}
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
