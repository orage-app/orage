import { Children, isValidElement, ReactNode, Ref } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Gradient, sizes, spacing } from '../../theme';
import Reveal from './Reveal';

interface ScreenBackgroundProps {
  gradient: Gradient;
  children: ReactNode;
}

// Full-screen vertical gradient, fixed behind everything.
export default function ScreenBackground({ gradient, children }: ScreenBackgroundProps) {
  return (
    <View style={styles.fill}>
      <LinearGradient
        style={StyleSheet.absoluteFill}
        colors={gradient.colors as unknown as [string, string, ...string[]]}
        locations={gradient.locations as unknown as [number, number, ...number[]]}
      />
      {children}
    </View>
  );
}

interface ScrollScreenProps {
  gradient: Gradient;
  // Art painted behind the top of the content (SkyHeader); it scrolls with the content.
  backdrop?: ReactNode;
  topPadding?: number;
  // Each child fades in one after another on first render (skip it when a child's layout y is read).
  reveal?: boolean;
  children: ReactNode;
  ref?: Ref<ScrollView>;
}

// A tab screen: gradient, safe-area top padding, gutter, and room for the floating tab bar.
export function ScrollScreen({
  gradient,
  backdrop,
  topPadding = spacing.section,
  reveal = false,
  children,
  ref,
}: ScrollScreenProps) {
  const insets = useSafeAreaInsets();
  return (
    <ScreenBackground gradient={gradient}>
      <ScrollView
        ref={ref}
        style={styles.fill}
        contentContainerStyle={[
          styles.content,
          { paddingTop: insets.top + topPadding, paddingBottom: insets.bottom + sizes.screenBottomPadding },
        ]}
        showsVerticalScrollIndicator={false}
      >
        {backdrop}
        {reveal
          ? Children.toArray(children).map((child, i) => (
              <Reveal key={isValidElement(child) ? child.key : i} index={i}>
                {child}
              </Reveal>
            ))
          : children}
      </ScrollView>
    </ScreenBackground>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  content: { gap: spacing.xxl, paddingHorizontal: sizes.screenGutter },
});
