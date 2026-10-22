import { Children, isValidElement, ReactElement, ReactNode, Ref } from 'react';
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

interface InkOnSkyProps {
  children: ReactNode;
}

// Text on the sky painting, multiplied into it so it keeps its contrast on pale and busy skies (the
// user's Figma, 2026-10-22). Use as a direct child of a ScrollScreen with a backdrop: a blended
// view only mixes with what its own parent drew before it (Android draws each parent with blended
// children on its own layer), so the blend sits on the block that is the sky's sibling, the
// Reveal wrapper when the screen reveals its blocks.
export function InkOnSky({ children }: InkOnSkyProps) {
  return <View style={styles.multiply}>{children}</View>;
}

const isInkOnSky = (child: ReactNode): child is ReactElement<InkOnSkyProps> =>
  isValidElement(child) && child.type === InkOnSky;

interface ScrollScreenProps {
  gradient: Gradient;
  // Art painted behind the top of the content (SkyHeader); it scrolls with the content.
  backdrop?: ReactNode;
  topPadding?: number;
  // Each child fades in one after another on first render (skip it when a child's layout y is read).
  reveal?: boolean;
  // A strip in the gradient's top colour behind the status bar, so scrolled content doesn't run
  // under the clock (screens without a sky painting up there; TEST_FINDINGS E1).
  statusBarBackdrop?: boolean;
  children: ReactNode;
  ref?: Ref<ScrollView>;
}

// A tab screen: gradient, safe-area top padding, gutter, and room for the floating tab bar.
export function ScrollScreen({
  gradient,
  backdrop,
  topPadding = spacing.section,
  reveal = false,
  statusBarBackdrop = false,
  children,
  ref,
}: ScrollScreenProps) {
  const insets = useSafeAreaInsets();
  const top = gradient.colors[0];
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
          ? Children.toArray(children).map((child, i) =>
              isInkOnSky(child) ? (
                <Reveal key={child.key} index={i} style={styles.multiply}>
                  {child.props.children}
                </Reveal>
              ) : (
                <Reveal key={isValidElement(child) ? child.key : i} index={i}>
                  {child}
                </Reveal>
              )
            )
          : children}
      </ScrollView>
      {statusBarBackdrop && insets.top > 0 && (
        // Solid behind the status bar, then a short fade so content slides under it softly.
        <LinearGradient
          style={[styles.statusBar, { height: insets.top + STATUS_BAR_FADE }]}
          colors={[top, top, `${top}00`]}
          locations={[0, insets.top / (insets.top + STATUS_BAR_FADE), 1]}
        />
      )}
    </ScreenBackground>
  );
}

const STATUS_BAR_FADE = spacing.lg;

const styles = StyleSheet.create({
  fill: { flex: 1 },
  statusBar: { position: 'absolute', top: 0, left: 0, right: 0, pointerEvents: 'none' },
  content: { gap: spacing.xxl, paddingHorizontal: sizes.screenGutter },
  multiply: { mixBlendMode: 'multiply' },
});
