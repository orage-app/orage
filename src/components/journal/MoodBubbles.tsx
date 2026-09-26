import { Pressable, StyleSheet, View } from 'react-native';
import { getMoodIcon, MOOD_ICONS } from '../../content/moodIcons';
import { MAX_MOODS } from '../../domain/journal';
import { colors, radii, shadows, sizes, spacing } from '../../theme';
import MoodIcon from '../MoodIcon';

interface MoodBubbleProps {
  id: string;
  onPress?: () => void;
  dimmed?: boolean;
}

export function MoodBubble({ id, onPress, dimmed = false }: MoodBubbleProps) {
  const label = getMoodIcon(id)?.label ?? id;
  const bubble = (
    <View style={[styles.bubble, dimmed && styles.dimmed]}>
      <MoodIcon id={id} />
    </View>
  );
  if (!onPress) {
    return (
      <View accessible accessibilityLabel={label}>
        {bubble}
      </View>
    );
  }
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ selected: dimmed }} onPress={onPress}>
      {bubble}
    </Pressable>
  );
}

// Saved moods in a row, read-only.
export function MoodRow({ moods }: { moods: string[] }) {
  return (
    <View style={styles.row}>
      {moods.map((id) => (
        <MoodBubble key={id} id={id} />
      ))}
    </View>
  );
}

// The empty circles moods go into. Tapping a filled one takes it back out.
export function MoodSlots({ moods, onRemove }: { moods: string[]; onRemove: (id: string) => void }) {
  return (
    <View style={styles.slots}>
      {Array.from({ length: MAX_MOODS }, (_, i) => {
        const id = moods[i];
        return (
          <View key={i} style={styles.slot}>
            {id ? <MoodBubble id={id} onPress={() => onRemove(id)} /> : <View style={styles.emptySlot} />}
          </View>
        );
      })}
    </View>
  );
}

// Small vertical offsets so the icons look scattered on the page rather than gridded.
const SCATTER = [10, -8, 14, -4, 6, -12, 12, -2];

// Every mood, loosely scattered. Picked ones stay in place, faded.
export function MoodCluster({ moods, onToggle }: { moods: string[]; onToggle: (id: string) => void }) {
  return (
    <View style={styles.cluster}>
      {MOOD_ICONS.map((icon, i) => (
        <View key={icon.id} style={{ transform: [{ translateY: SCATTER[i % SCATTER.length] }] }}>
          <MoodBubble id={icon.id} dimmed={moods.includes(icon.id)} onPress={() => onToggle(icon.id)} />
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  bubble: {
    width: sizes.moodBubble,
    height: sizes.moodBubble,
    borderRadius: radii.pill,
    backgroundColor: colors.surfaceSolid,
    alignItems: 'center',
    justifyContent: 'center',
    ...shadows.paper,
  },
  dimmed: { opacity: 0.35 },
  row: { flexDirection: 'row', gap: spacing.lg },
  slots: { flexDirection: 'row', gap: spacing.xl },
  slot: { width: sizes.moodSlot, height: sizes.moodSlot, alignItems: 'center', justifyContent: 'center' },
  emptySlot: {
    width: sizes.moodSlot,
    height: sizes.moodSlot,
    borderRadius: radii.pill,
    borderWidth: sizes.sketchStroke,
    borderColor: colors.sketch,
  },
  cluster: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    columnGap: spacing.lg,
    rowGap: spacing.xl,
    paddingVertical: spacing.lg,
  },
});
