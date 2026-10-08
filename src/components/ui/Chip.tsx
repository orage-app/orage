import { StyleSheet, Text, View } from 'react-native';
import { colors, maxFontScale, radii, sizes, spacing, typography } from '../../theme';
import Icon, { IconName } from '../Icon';

interface ChipProps {
  icon?: IconName;
  label: string;
  background?: string;
  selected?: boolean;
}

// Tinted pill: onboarding picks, storm days, reminder frequencies. Selected reads like the primary button.
export default function Chip({ icon, label, background = colors.surfaceTranslucent, selected = false }: ChipProps) {
  const color = selected ? colors.surfaceSolid : colors.textPrimary;
  return (
    <View style={[styles.chip, { backgroundColor: selected ? colors.textPrimary : background }]}>
      {icon && <Icon name={icon} size={sizes.iconSm} color={color} />}
      <Text style={[typography.bodyStrong, { color }]} maxFontSizeMultiplier={maxFontScale.pill}>
        {label}
      </Text>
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
});
