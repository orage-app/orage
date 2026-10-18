import { ReactNode, useEffect, useRef } from 'react';
import { AppState, StyleProp, ViewStyle } from 'react-native';
import Animated, {
  cancelAnimation,
  SharedValue,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withTiming,
} from 'react-native-reanimated';
import { durations, easings, revealMaxIndex, revealOffset } from '../../theme';

// A fade started just as the app goes to the background can stay stuck at its first frame on
// Android (Home came back empty when the app was left during launch). When the app is back in
// front, a fade (0 → 1) short of its end jumps there; onFinish runs then, as at a normal end.
export function useFinishOnResume(progress: SharedValue<number>, onFinish?: () => void) {
  const finish = useRef(onFinish);
  finish.current = onFinish;
  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => {
      if (state !== 'active' || progress.value >= 1) return;
      cancelAnimation(progress);
      progress.value = 1;
      finish.current?.();
    });
    return () => subscription.remove();
  }, [progress]);
}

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
  useFinishOnResume(progress);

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
  useFinishOnResume(progress);

  const fadeStyle = useAnimatedStyle(() => ({ opacity: progress.value }));
  return <Animated.View style={[style, fadeStyle]}>{children}</Animated.View>;
}
