import { ReactNode, useEffect } from 'react';
import { StyleProp, ViewStyle } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withTiming,
} from 'react-native-reanimated';
import { durations, easings, revealMaxIndex, revealOffset } from '../../theme';

// Style for the block at `index`: fades in while rising a little, one after another, on mount.
// Tab screens mount once per launch, so it plays on the first visit only. Off with reduce motion.
// A plain animated style, not an `entering` layout animation: those drift out of place inside a
// ScrollView on native.
export function useRevealStyle(index: number) {
  const reduceMotion = useReducedMotion();
  const progress = useSharedValue(reduceMotion ? 1 : 0);

  useEffect(() => {
    if (reduceMotion) return;
    progress.value = withDelay(
      Math.min(index, revealMaxIndex) * durations.stagger,
      withTiming(1, { duration: durations.slow, easing: easings.standard })
    );
  }, [index, progress, reduceMotion]);

  return useAnimatedStyle(() => ({
    opacity: progress.value,
    transform: [{ translateY: (1 - progress.value) * revealOffset }],
  }));
}

interface RevealProps {
  index: number;
  style?: StyleProp<ViewStyle>;
  children: ReactNode;
}

export default function Reveal({ index, style, children }: RevealProps) {
  const revealStyle = useRevealStyle(index);
  return <Animated.View style={[style, revealStyle]}>{children}</Animated.View>;
}

interface FadeInViewProps {
  play?: boolean; // false: shown at once (e.g. the first section, already revealed with the screen)
  style?: StyleProp<ViewStyle>;
  children: ReactNode;
}

// A plain fade on mount, for content swapped in place (key it by what it shows). Like Reveal, an
// animated style rather than an `entering` animation, so it stays put inside a ScrollView.
export function FadeInView({ play = true, style, children }: FadeInViewProps) {
  const reduceMotion = useReducedMotion();
  const animate = play && !reduceMotion;
  const progress = useSharedValue(animate ? 0 : 1);

  useEffect(() => {
    if (animate) progress.value = withTiming(1, { duration: durations.base });
  }, [animate, progress]);

  const fadeStyle = useAnimatedStyle(() => ({ opacity: progress.value }));
  return <Animated.View style={[style, fadeStyle]}>{children}</Animated.View>;
}
