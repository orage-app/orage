import { useEffect, useState } from 'react';
import { LayoutRectangle, Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { colors, durations, easings, maxFontScale, radii, shadows, sizes, spacing, typography } from '../../theme';

interface SegmentedControlProps<T extends string> {
  options: { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
}

// Pill track with a white thumb that slides to the selected segment ("List | Calendar"). Drawn like
// the tab bar (grey track, white thumb with a soft shadow) so it reads on pale pages and skies alike.
export default function SegmentedControl<T extends string>({ options, value, onChange }: SegmentedControlProps<T>) {
  const [layouts, setLayouts] = useState<Record<string, LayoutRectangle>>({});
  const x = useSharedValue(0);
  const width = useSharedValue(0);
  const selected = layouts[value];

  useEffect(() => {
    if (!selected) return;
    const first = width.value === 0; // jump into place on first layout, slide afterwards
    const timing = { duration: first ? 0 : durations.base, easing: easings.standard };
    x.value = withTiming(selected.x, timing);
    width.value = withTiming(selected.width, timing);
  }, [selected, x, width]);

  const thumbStyle = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }], width: width.value }));

  return (
    <View style={styles.track} accessibilityRole="tablist">
      <Animated.View style={[styles.thumb, thumbStyle, !selected && styles.hidden]} />
      {options.map((option) => {
        const active = option.value === value;
        return (
          <Pressable
            key={option.value}
            style={styles.segment}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
            onLayout={(e) => {
              const layout = e.nativeEvent.layout;
              setLayouts((prev) => ({ ...prev, [option.value]: layout }));
            }}
            onPress={() => {
              if (active) return;
              onChange(option.value);
            }}
          >
            <Text
              maxFontSizeMultiplier={maxFontScale.pill}
              style={active ? typography.bodyStrong : [typography.body, styles.inactive]}
            >
              {option.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  track: {
    flexDirection: 'row',
    padding: sizes.segmentPadding,
    borderRadius: radii.pill,
    backgroundColor: colors.tabBar,
  },
  thumb: {
    position: 'absolute',
    top: sizes.segmentPadding,
    bottom: sizes.segmentPadding,
    left: 0,
    borderRadius: radii.pill,
    backgroundColor: colors.surfaceSolid,
    ...shadows.soft,
  },
  hidden: { opacity: 0 },
  segment: {
    minHeight: sizes.segmentHeight,
    justifyContent: 'center',
    paddingHorizontal: spacing.md + spacing.xs,
    borderRadius: radii.pill,
  },
  inactive: { color: colors.textSecondary },
});
