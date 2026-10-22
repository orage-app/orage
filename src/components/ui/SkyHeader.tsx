import { useEffect, useId, useState } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';
import Svg, { Defs, G, Image as SvgImage, LinearGradient, Mask, Rect, Stop } from 'react-native-svg';
import { scheduleOnRN } from 'react-native-worklets';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { PaintingId } from '../../content/skies';
import { getPaintingSource } from '../../illustrations';
import { durations, palette, Season, sizes, skyVeil, skyWash } from '../../theme';
import { cssGradientLine } from './cssGradientLine';
import { useFinishOnResume } from './Reveal';

interface SkyHeaderProps {
  painting: PaintingId;
  season: Season;
  height?: number; // band height below the safe area
  // 'flat': the season's even white veil. 'wash': a diagonal one, clear at the top right and
  // white behind the title at the bottom left (Home and Season, the user's Figma).
  veil?: 'flat' | 'wash';
}

// Today's watercolor sky painted behind a screen header: full-bleed, veiled so ink text reads on
// dark skies (a flat veil, or a diagonal wash towards the title). Its bottom fades to transparent (an SVG mask over the painting and its veil), so it
// melts into whatever the fixed background gradient shows behind it as the page scrolls. Place it
// first inside a ScrollScreen. It fades in on load, and a new painting crossfades in over the one
// before.
export default function SkyHeader({
  painting,
  season,
  height: bandHeight = sizes.skyHeaderHeight,
  veil = 'flat',
}: SkyHeaderProps) {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const height = insets.top + bandHeight;
  // The painting on show, and the one it's fading in over (dropped once it's covered).
  const [layers, setLayers] = useState<PaintingId[]>([painting]);
  useEffect(() => {
    setLayers((shown) => (shown[shown.length - 1] === painting ? shown : [shown[shown.length - 1], painting]));
  }, [painting]);
  const settle = (id: PaintingId) => setLayers((shown) => (shown[shown.length - 1] === id ? [id] : shown));

  return (
    <View style={[styles.band, { height }]}>
      {layers.map((id) => (
        <SkyLayer
          key={id}
          painting={id}
          veil={veil === 'wash' ? 'wash' : skyVeil[season]}
          width={width}
          height={height}
          onShown={() => settle(id)}
        />
      ))}
    </View>
  );
}

interface SkyLayerProps {
  painting: PaintingId;
  veil: string; // a flat veil's colour, or 'wash'
  width: number;
  height: number;
  onShown: () => void;
}

function SkyLayer({ painting, veil, width, height, onShown }: SkyLayerProps) {
  const reduceMotion = useReducedMotion();
  const opacity = useSharedValue(reduceMotion ? 1 : 0);
  useEffect(() => {
    if (opacity.value === 1) {
      onShown(); // reduced motion: swapped at once
      return;
    }
    opacity.value = withTiming(1, { duration: durations.skyCrossfade }, (finished) => {
      if (finished) scheduleOnRN(onShown);
    });
    // Runs once per layer: a layer's painting never changes (layers are keyed by it).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useFinishOnResume(opacity, onShown);
  const style = useAnimatedStyle(() => ({ opacity: opacity.value }));
  const fadeTop = Math.max(0, height - sizes.skyFadeHeight);
  // Unique per layer: on web SVG ids are global, and Home and Season show the same painting at
  // the same time, so Season's sky took Home's (taller) fade.
  const maskId = `sky-fade-${useId().replace(/[^a-zA-Z0-9]/g, '')}`;

  return (
    <Animated.View style={[StyleSheet.absoluteFill, style]}>
      <Svg width={width} height={height}>
        <Defs>
          {/* Both in the band's own points: in bounding-box units Android measured them on the
              painting, which is cropped past the band's bottom (most on Season's shorter band),
              so the fade ended below the band and the sky stopped on a hard edge. */}
          <LinearGradient id={`${maskId}-ramp`} gradientUnits="userSpaceOnUse" x1={0} y1={fadeTop} x2={0} y2={height}>
            <Stop offset={0} stopColor={palette.white} stopOpacity={1} />
            <Stop offset={1} stopColor={palette.white} stopOpacity={0} />
          </LinearGradient>
          <Mask id={maskId} maskUnits="userSpaceOnUse" x={0} y={0} width={width} height={height}>
            <Rect width={width} height={height} fill={`url(#${maskId}-ramp)`} />
          </Mask>
          {veil === 'wash' && (
            <LinearGradient id={`${maskId}-wash`} gradientUnits="userSpaceOnUse" {...cssGradientLine(skyWash.angle, width, height)}>
              {skyWash.stops.map((stop) => (
                <Stop key={stop.offset} offset={stop.offset} stopColor={palette.white} stopOpacity={stop.opacity} />
              ))}
            </LinearGradient>
          )}
        </Defs>
        <G mask={`url(#${maskId})`}>
          <SvgImage
            href={getPaintingSource(painting)}
            width={width}
            height={height}
            preserveAspectRatio="xMidYMid slice"
          />
          <Rect width={width} height={height} fill={veil === 'wash' ? `url(#${maskId}-wash)` : veil} />
        </G>
      </Svg>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  band: { position: 'absolute', top: 0, left: 0, right: 0, overflow: 'hidden', pointerEvents: 'none' },
});
