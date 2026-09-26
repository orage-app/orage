import { StyleSheet, Text, View } from 'react-native';
import { colors, radii, spacing, typography } from '../../theme';

// Small grey pill, e.g. "28d cycle".
export default function Badge({ label }: { label: string }) {
  return (
    <View style={styles.badge}>
      <Text style={[typography.bodyStrong, styles.text]}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    paddingVertical: spacing.xs + spacing.xs / 2,
    paddingHorizontal: spacing.md,
    borderRadius: radii.pill,
    backgroundColor: colors.badge,
  },
  text: { color: colors.badgeText },
});
