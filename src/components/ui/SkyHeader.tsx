import { StyleSheet, useWindowDimensions, View } from 'react-native';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { getTodayISO } from '../../domain/dateMath';
import { getPaintingForDate } from '../../domain/skies';
import { getPaintingSource } from '../../illustrations';
import { durations, Gradient, gradientColorAt, Season, sizes, skyVeil, withAlpha } from '../../theme';

interface SkyHeaderProps {
  referenceDay: number;
  season: Season;
  gradient: Gradient; // the screen's background, so the sky fades into it
  height?: number; // band height below the safe area
}

// Today's watercolor sky painted behind a screen header: full-bleed, veiled so ink text reads on
// dark skies, and fading out into the background gradient. Place it first inside a ScrollScreen.
export default function SkyHeader({ referenceDay, season, gradient, height: bandHeight = sizes.skyHeaderHeight }: SkyHeaderProps) {
  const insets = useSafeAreaInsets();
  const { height: windowHeight } = useWindowDimensions();
  const height = insets.top + bandHeight;
  const source = getPaintingSource(getPaintingForDate(getTodayISO(), referenceDay));
  const fadeTo = gradientColorAt(gradient, height / windowHeight);

  return (
    <View style={[styles.band, { height }]}>
      <Image
        style={StyleSheet.absoluteFill}
        source={source}
        contentFit="cover"
        transition={{ duration: durations.skyCrossfade, effect: 'cross-dissolve' }}
      />
      <View style={[StyleSheet.absoluteFill, { backgroundColor: skyVeil[season] }]} />
      <LinearGradient
        style={[styles.fade, { height: sizes.skyFadeHeight }]}
        colors={[withAlpha(fadeTo, 0), fadeTo]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  band: { position: 'absolute', top: 0, left: 0, right: 0, overflow: 'hidden', pointerEvents: 'none' },
  fade: { position: 'absolute', left: 0, right: 0, bottom: 0 },
});
