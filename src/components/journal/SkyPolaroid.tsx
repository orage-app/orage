import { useEffect } from 'react';
import { Image, StyleSheet, Text } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withSpring } from 'react-native-reanimated';
import { JournalSky } from '../../domain/types';
import { getPaintingSource } from '../../illustrations';
import { colors, radii, shadows, sizes, spacing, springs, typography } from '../../theme';
import { useFinishOnResume } from '../ui/Reveal';
import { PAINTING_WEATHER } from '../../content/skies';

interface SkyPolaroidProps {
  sky: JournalSky;
  width?: number;
  tilted?: boolean; // the chosen sky sits slightly askew, like a photo pasted on the page
  animateIn?: boolean; // a sky just picked: it drops onto the page and settles at its tilt
}

const TILT = -2;
// Where a freshly picked polaroid starts, before it springs to rest.
const DROP_TILT = -9;
const DROP_SCALE = 0.85;

const IMAGE_RATIO = 1.35; // landscape crop, as in the mockup

// The weather word only: with the season's name in front, a late sky ("Between seasons · Storm
// incoming") didn't fit the card's one line (TEST_FINDINGS E39). The word comes from the painting,
// in the app's language; the saved word (the language of that day) is a dead fallback: validation
// refuses paintings Orage doesn't know, so it never runs.
export function skyCaption(sky: Pick<JournalSky, 'painting' | 'weather'>): string {
  return PAINTING_WEATHER[sky.painting]?.label ?? sky.weather;
}

export default function SkyPolaroid({ sky, width = sizes.polaroid, tilted = false, animateIn = false }: SkyPolaroidProps) {
  const imageWidth = width - spacing.sm * 2;
  const reduceMotion = useReducedMotion();
  const dropping = animateIn && !reduceMotion;
  const progress = useSharedValue(dropping ? 0 : 1);

  useEffect(() => {
    if (dropping) progress.value = withSpring(1, springs.soft);
  }, [dropping, progress]);
  useFinishOnResume(progress);

  const restTilt = tilted ? TILT : 0;
  const motionStyle = useAnimatedStyle(() => ({
    transform: [
      { rotate: `${DROP_TILT + (restTilt - DROP_TILT) * progress.value}deg` },
      { scale: DROP_SCALE + (1 - DROP_SCALE) * progress.value },
    ],
  }));

  return (
    <Animated.View style={[styles.frame, { width }, tilted && styles.centered, motionStyle]}>
      <Image
        source={getPaintingSource(sky.painting)}
        style={[styles.image, { width: imageWidth, height: imageWidth / IMAGE_RATIO }]}
        resizeMode="cover"
      />
      <Text style={[typography.caption, styles.caption]} numberOfLines={1}>
        {skyCaption(sky)}
      </Text>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  frame: {
    backgroundColor: colors.surfaceSolid,
    borderRadius: radii.polaroid,
    padding: spacing.sm,
    paddingBottom: spacing.sm,
    ...shadows.paper,
  },
  centered: { alignSelf: 'center' },
  image: { borderRadius: radii.polaroid / 2 },
  caption: { textAlign: 'center', color: colors.textTertiary, marginTop: spacing.sm },
});
