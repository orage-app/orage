import { useEffect } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { BottomTabBarProps } from '@react-navigation/bottom-tabs';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Icon, { IconName } from '../components/Icon';
import { haptics } from '../components/ui';
import { colors, maxFontScale, radii, shadows, sizes, springs, typography } from '../theme';
import { getTabBarBottom } from './tabBarPlacement';

const TAB_ICONS: Record<string, IconName> = {
  Home: 'house',
  Forecast: 'calendar-days',
  Season: 'frame',
  Settings: 'user',
};

const SLOT_WIDTH = sizes.tabBarWidth / 4;
// Same margin around the capsule on all sides (80pt slot, 72pt capsule -> 4pt each side).
const CAPSULE_HEIGHT = sizes.tabBarHeight - (SLOT_WIDTH - sizes.tabActiveSize);

// Floating translucent pill. The active tab sits in a white capsule that slides between slots.
export default function FloatingTabBar({ state, navigation, descriptors }: BottomTabBarProps) {
  const insets = useSafeAreaInsets();
  const capsuleX = useSharedValue(state.index * SLOT_WIDTH);

  useEffect(() => {
    capsuleX.value = withSpring(state.index * SLOT_WIDTH, springs.snappy);
  }, [state.index, capsuleX]);

  const capsuleStyle = useAnimatedStyle(() => ({ transform: [{ translateX: capsuleX.value }] }));

  return (
    <View style={[styles.wrapper, { bottom: getTabBarBottom(insets.bottom) }]}>
      <View style={styles.bar} accessibilityRole="tablist">
        <Animated.View style={[styles.capsuleSlot, capsuleStyle]}>
          <View style={styles.capsule} />
        </Animated.View>
        {state.routes.map((route, index) => {
          const focused = state.index === index;
          const label = descriptors[route.key].options.title ?? route.name;
          return (
            <Pressable
              key={route.key}
              style={styles.slot}
              accessibilityRole="tab"
              accessibilityState={{ selected: focused }}
              accessibilityLabel={label}
              onPress={() => {
                const event = navigation.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
                if (!focused && !event.defaultPrevented) {
                  haptics.select();
                  navigation.navigate(route.name, route.params);
                }
              }}
              onLongPress={() => navigation.emit({ type: 'tabLongPress', target: route.key })}
            >
              <Icon name={TAB_ICONS[route.name]} size={sizes.iconLg} color={focused ? colors.textPrimary : colors.iconMuted} />
              {!focused && (
                <Text style={typography.caption} maxFontSizeMultiplier={maxFontScale.tabBar} numberOfLines={1}>
                  {label}
                </Text>
              )}
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: { position: 'absolute', left: 0, right: 0, alignItems: 'center', pointerEvents: 'box-none' },
  bar: {
    flexDirection: 'row',
    width: sizes.tabBarWidth,
    height: sizes.tabBarHeight,
    borderRadius: radii.pill,
    backgroundColor: colors.tabBar,
    ...shadows.bar,
  },
  capsuleSlot: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    width: SLOT_WIDTH,
    alignItems: 'center',
    justifyContent: 'center',
  },
  capsule: {
    width: sizes.tabActiveSize,
    height: CAPSULE_HEIGHT,
    borderRadius: radii.pill,
    backgroundColor: colors.surfaceSolid,
    ...shadows.soft,
  },
  slot: { width: SLOT_WIDTH, alignItems: 'center', justifyContent: 'center', gap: sizes.tabLabelGap },
});
