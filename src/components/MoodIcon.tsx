import { StyleSheet, Text } from 'react-native';
import { getMoodIcon } from '../content/moodIcons';
import { sizes } from '../theme';

interface MoodIconProps {
  id: string;
}

// The single place mood icons are drawn. Swap the placeholder glyph for the final icon
// library here (e.g. a Record<id, IconComponent>), and every journal screen follows.
export default function MoodIcon({ id }: MoodIconProps) {
  const icon = getMoodIcon(id);
  if (!icon) return null;
  return (
    <Text style={styles.glyph} accessible={false}>
      {icon.placeholder}
    </Text>
  );
}

const styles = StyleSheet.create({
  glyph: { fontSize: sizes.moodGlyph, lineHeight: sizes.moodGlyph * 1.25, textAlign: 'center' },
});
