import { StyleSheet, View } from 'react-native';
import { colors, radii, sizes, spacing } from '../../theme';
import Icon, { IconName } from '../Icon';
import PressableScale from './PressableScale';

interface IconButtonProps {
  icon: IconName;
  label: string; // accessibility label, the button has no text
  onPress: () => void;
  marker?: boolean; // a small navy dot: something waiting, e.g. today's journal page is still blank
}

// Round translucent button sitting on the sky (the journal button on Home).
export default function IconButton({ icon, label, onPress, marker = false }: IconButtonProps) {
  return (
    <PressableScale
      style={styles.button}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={spacing.xs}
    >
      <Icon name={icon} size={sizes.iconLg} />
      {marker && <View style={styles.marker} />}
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  button: {
    width: sizes.journalButton,
    height: sizes.journalButton - spacing.sm,
    borderRadius: radii.pill,
    backgroundColor: colors.journalButton,
    alignItems: 'center',
    justifyContent: 'center',
  },
  // The app's only dot, and its one meaning: something is waiting for you.
  marker: {
    position: 'absolute',
    top: spacing.md,
    right: spacing.lg,
    width: sizes.markerDot,
    height: sizes.markerDot,
    borderRadius: radii.pill,
    backgroundColor: colors.handAccent,
  },
});
