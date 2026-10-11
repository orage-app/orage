import { StyleSheet, Text } from 'react-native';
import { colors, maxFontScale, opacities, radii, sizes, spacing, typography } from '../../theme';
import Icon, { IconName } from '../Icon';
import PressableScale from './PressableScale';

interface ButtonProps {
  label: string;
  onPress: () => void;
  // primary: ink pill · secondary: white pill · link: plain text
  variant?: 'primary' | 'secondary' | 'link';
  icon?: IconName;
  disabled?: boolean;
  color?: string; // text color override (e.g. caution)
  compact?: boolean; // shorter pill, for a button inside a card
}

export default function Button({ label, onPress, variant = 'primary', icon, disabled = false, color, compact = false }: ButtonProps) {
  const textColor =
    color ?? (variant === 'primary' ? colors.surfaceSolid : variant === 'link' ? colors.textSecondary : colors.textPrimary);
  return (
    <PressableScale
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      hitSlop={variant === 'link' ? spacing.sm : undefined}
      style={[styles.base, styles[variant], compact && variant !== 'link' && styles.compact, disabled && styles.disabled]}
    >
      {icon && <Icon name={icon} size={sizes.iconSm} color={textColor} />}
      <Text
        style={[variant === 'link' ? typography.body : typography.bodyStrong, { color: textColor }]}
        maxFontSizeMultiplier={maxFontScale.pill}
      >
        {label}
      </Text>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  base: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.sm },
  primary: {
    minHeight: sizes.rowHeight,
    paddingHorizontal: spacing.xxl,
    borderRadius: radii.pill,
    backgroundColor: colors.textPrimary,
  },
  secondary: {
    minHeight: sizes.rowHeight,
    paddingHorizontal: spacing.xxl,
    borderRadius: radii.pill,
    backgroundColor: colors.surface,
  },
  link: { alignSelf: 'center', paddingVertical: spacing.xs },
  compact: { minHeight: sizes.buttonCompact, paddingHorizontal: spacing.xl },
  disabled: { opacity: opacities.disabled },
});
