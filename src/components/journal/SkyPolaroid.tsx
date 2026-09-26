import { Image, StyleSheet, Text, View } from 'react-native';
import { getPhaseLabel } from '../../domain/phaseContent';
import { JournalSky } from '../../domain/types';
import { getIllustration } from '../../illustrations';
import { colors, radii, shadows, sizes, spacing, typography } from '../../theme';

interface SkyPolaroidProps {
  sky: JournalSky;
  width?: number;
  tilted?: boolean; // the chosen sky sits slightly askew, like a photo pasted on the page
}

const IMAGE_RATIO = 1.35; // landscape crop, as in the mockup

export function skyCaption(sky: Pick<JournalSky, 'phase' | 'weather'>): string {
  return `${getPhaseLabel(sky.phase)} · ${sky.weather}`;
}

export default function SkyPolaroid({ sky, width = sizes.polaroid, tilted = false }: SkyPolaroidProps) {
  const imageWidth = width - spacing.sm * 2;

  return (
    <View style={[styles.frame, { width }, tilted && styles.tilted]}>
      <Image
        source={getIllustration(sky.referenceDay, sky.variant)}
        style={[styles.image, { width: imageWidth, height: imageWidth / IMAGE_RATIO }]}
        resizeMode="cover"
      />
      <Text style={[typography.caption, styles.caption]} numberOfLines={1}>
        {skyCaption(sky)}
      </Text>
    </View>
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
  tilted: { alignSelf: 'center', transform: [{ rotate: '-2deg' }] },
  image: { borderRadius: radii.polaroid / 2 },
  caption: { textAlign: 'center', color: colors.textTertiary, marginTop: spacing.sm },
});
