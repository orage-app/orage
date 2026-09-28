import { StyleSheet, Text, View } from 'react-native';
import { colors, maxFontScale, radii, sizes, spacing, typography } from '../../theme';
import Icon, { IconName } from '../Icon';

interface BadgeProps {
  label: string;
  icon?: IconName; // after the label, e.g. the sun on "~May 14"
  background?: string;
}

// Small pill: "~May 14 ☀", "Current".
export default function Badge({ label, icon, background = colors.badge }: BadgeProps) {
  return (
    <View style={[styles.badge, { backgroundColor: background }]}>
      <Text style={[typography.bodyStrong, styles.text]} maxFontSizeMultiplier={maxFontScale.pill}>{label}</Text>
      {icon && <Icon name={icon} size={sizes.iconSm} color={colors.badgeText} />}
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    paddingVertical: spacing.xs + spacing.xs / 2,
    paddingHorizontal: spacing.md,
    borderRadius: radii.pill,
  },
  text: { color: colors.badgeText },
});
