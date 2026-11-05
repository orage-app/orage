import { StyleSheet, Text, View } from 'react-native';
import { colors, maxFontScale, radii, sizes, spacing, typography } from '../../theme';
import Icon, { IconName } from '../Icon';

interface BadgeProps {
  label: string;
  icon?: IconName; // after the label, e.g. the sun on "~May 14"
  background?: string;
}

// Small pill: "~May 14 ☀", "Current", "Today". As tall as a line of text, so "Today" beside the
// Forecast calendar's date doesn't push the day card down (TEST_FINDINGS P23).
export default function Badge({ label, icon, background = colors.badge }: BadgeProps) {
  return (
    <View style={[styles.badge, { backgroundColor: background }]}>
      <Text style={[typography.label, styles.text]} maxFontSizeMultiplier={maxFontScale.pill}>{label}</Text>
      {icon && <Icon name={icon} size={sizes.iconSm} color={colors.badgeText} />}
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    minHeight: sizes.badgeHeight, // grows with a large font size
    paddingHorizontal: spacing.sm,
    borderRadius: radii.pill,
  },
  text: { fontFamily: typography.bodyStrong.fontFamily, color: colors.badgeText },
});
