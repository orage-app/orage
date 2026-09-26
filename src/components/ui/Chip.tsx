import { StyleSheet, Text, View } from 'react-native';
import { colors, radii, sizes, spacing, typography } from '../../theme';
import Icon, { IconName } from '../Icon';

interface ChipProps {
  icon?: IconName;
  label: string;
  // 'tint': a filled pill (Season traits, onboarding picks). 'glow': a word over a soft halo (Home).
  variant?: 'tint' | 'glow';
  background?: string;
  selected?: boolean;
}

export default function Chip({ icon, label, variant = 'tint', background, selected = false }: ChipProps) {
  const fill = variant === 'glow' ? colors.chipGlow : (background ?? colors.surfaceTranslucent);
  return (
    <View style={[styles.chip, { backgroundColor: selected ? colors.surfaceSolid : fill }, variant === 'glow' && styles.glow]}>
      {icon && <Icon name={icon} size={sizes.iconSm} />}
      <Text style={typography.bodyStrong}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs + spacing.xs / 2,
    height: sizes.chipHeight,
    paddingHorizontal: spacing.md + spacing.xs / 2,
    borderRadius: radii.pill,
  },
  // Halo, not a pill: no edge, just a warm blur of light behind the word.
  glow: {
    shadowColor: colors.chipGlow,
    shadowOpacity: 1,
    shadowRadius: spacing.md,
    shadowOffset: { width: 0, height: 0 },
  },
});
