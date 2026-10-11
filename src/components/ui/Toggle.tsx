import { useEffect } from 'react';
import { Pressable, StyleSheet } from 'react-native';
import Animated, { interpolateColor, ReduceMotion, useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { colors, opacities, radii, shadows, sizes, spacing, springs } from '../../theme';

interface ToggleProps {
  value: boolean;
  onChange: (value: boolean) => void;
  label: string; // read out with the switch
  disabled?: boolean;
}

const KNOB = sizes.toggle.height - sizes.segmentPadding * 2;
const TRAVEL = sizes.toggle.width - sizes.toggle.height;

// The settings on/off switch: a sage track when on, grey when off, a white knob sliding across.
export default function Toggle({ value, onChange, label, disabled }: ToggleProps) {
  const progress = useSharedValue(value ? 1 : 0);

  useEffect(() => {
    progress.value = withSpring(value ? 1 : 0, { ...springs.snappy, reduceMotion: ReduceMotion.System });
  }, [value, progress]);

  const trackStyle = useAnimatedStyle(() => ({
    backgroundColor: interpolateColor(progress.value, [0, 1], [colors.toggleOff, colors.toggleOn]),
  }));
  const knobStyle = useAnimatedStyle(() => ({ transform: [{ translateX: progress.value * TRAVEL }] }));

  return (
    <Pressable
      onPress={() => onChange(!value)}
      disabled={disabled}
      hitSlop={spacing.sm}
      accessibilityRole="switch"
      accessibilityLabel={label}
      accessibilityState={{ checked: value, disabled }}
      style={disabled && styles.disabled}
    >
      <Animated.View style={[styles.track, trackStyle]}>
        <Animated.View style={[styles.knob, knobStyle]} />
      </Animated.View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  track: {
    width: sizes.toggle.width,
    height: sizes.toggle.height,
    borderRadius: radii.pill,
    padding: sizes.segmentPadding,
  },
  knob: {
    width: KNOB,
    height: KNOB,
    borderRadius: radii.pill,
    backgroundColor: colors.surfaceSolid,
    ...shadows.soft,
  },
  disabled: { opacity: opacities.dimmed },
});
