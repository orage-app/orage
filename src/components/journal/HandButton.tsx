import { Pressable, StyleSheet, Text } from 'react-native';
import { colors, maxFontScale, radii, sizes, spacing, typography } from '../../theme';

interface HandButtonProps {
  label: string;
  onPress: () => void;
  tone?: 'accent' | 'quiet'; // accent: moves the page forward; quiet: steps aside
}

// Hand-drawn outlined pill with a handwritten label.
export default function HandButton({ label, onPress, tone = 'accent' }: HandButtonProps) {
  const color = tone === 'accent' ? colors.handAccent : colors.handInk;
  const borderColor = tone === 'accent' ? colors.handAccent : colors.sketch;

  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [styles.button, { borderColor }, pressed && styles.pressed]}
    >
      <Text style={[typography.handButton, { color }]} maxFontSizeMultiplier={maxFontScale.pill}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    alignSelf: 'center',
    borderWidth: sizes.sketchStroke,
    borderRadius: radii.pill,
    paddingHorizontal: spacing.xxl,
    paddingVertical: spacing.sm,
    backgroundColor: colors.paper,
  },
  pressed: { opacity: 0.6 },
});
