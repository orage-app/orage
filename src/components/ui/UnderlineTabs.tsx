import { useEffect, useState } from 'react';
import { LayoutRectangle, Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { colors, durations, easings, maxFontScale, radii, sizes, spacing, typography } from '../../theme';

interface UnderlineTabsProps<T extends string> {
  options: { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
}

// Plain text tabs with a short sun-orange bar sliding under the active one (Season sections).
// Inactive tabs use textSecondary, not the paler grey, since they sit on the sky art.
export default function UnderlineTabs<T extends string>({ options, value, onChange }: UnderlineTabsProps<T>) {
  const [layouts, setLayouts] = useState<Record<string, LayoutRectangle>>({});
  const x = useSharedValue(-1);
  const selected = layouts[value];

  useEffect(() => {
    if (!selected) return;
    x.value = withTiming(selected.x, { duration: x.value < 0 ? 0 : durations.base, easing: easings.standard });
  }, [selected, x]);

  const barStyle = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }], opacity: x.value < 0 ? 0 : 1 }));

  return (
    <View style={styles.tabs} accessibilityRole="tablist">
      {options.map((option) => {
        const active = option.value === value;
        return (
          <Pressable
            key={option.value}
            style={styles.tab}
            hitSlop={spacing.sm}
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
              style={[typography.body, { color: active ? colors.textPrimary : colors.textSecondary }]}
              maxFontSizeMultiplier={maxFontScale.pill}
            >
              {option.label}
            </Text>
          </Pressable>
        );
      })}
      <Animated.View style={[styles.bar, barStyle]} />
    </View>
  );
}

const styles = StyleSheet.create({
  tabs: { flexDirection: 'row', gap: spacing.xxl, paddingBottom: spacing.sm + sizes.tabUnderline.height },
  tab: {},
  bar: {
    position: 'absolute',
    left: 0,
    bottom: 0,
    width: sizes.tabUnderline.width,
    height: sizes.tabUnderline.height,
    borderRadius: radii.pill,
    backgroundColor: colors.tabUnderline,
  },
});
