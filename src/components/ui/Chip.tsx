import { StyleSheet, Text, View } from 'react-native';
import { colors, radii, sizes, spacing, typography } from '../../theme';
import Icon, { IconName } from '../Icon';

interface ChipProps {
  icon?: IconName;
  label: string;
  background?: string;
  selected?: boolean;
}

// Tinted pill: Season traits, onboarding picks.
export default function Chip({ icon, label, background = colors.surfaceTranslucent, selected = false }: ChipProps) {
  return (
    <View style={[styles.chip, { backgroundColor: selected ? colors.surfaceSolid : background }]}>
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
});
