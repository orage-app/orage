import { Pressable, StyleSheet, Text } from 'react-native';
import { colors, maxFontScale, opacities, radii, sizes, spacing, typography } from '../../theme';

interface HandButtonProps {
  label: string;
  onPress: () => void;
  tone?: 'accent' | 'quiet'; // accent: moves the page forward; quiet: steps aside
}

// Hand-drawn pill with a handwritten label: filled in the accent, or a quiet outline.
export default function HandButton({ label, onPress, tone = 'accent' }: HandButtonProps) {
  const isAccent = tone === 'accent';

  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [styles.button, isAccent ? styles.accent : styles.quiet, pressed && styles.pressed]}
    >
      <Text
        style={[typography.handButton, { color: isAccent ? colors.paper : colors.handInk }]}
        maxFontSizeMultiplier={maxFontScale.pill}
      >
        {label}
      </Text>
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
  },
  accent: { borderColor: colors.handAccent, backgroundColor: colors.handAccent },
  quiet: { borderColor: colors.sketch, backgroundColor: colors.paper },
  pressed: { opacity: opacities.pressed },
});
