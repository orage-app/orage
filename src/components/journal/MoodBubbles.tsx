import { useMemo, useRef, useState } from 'react';
import { LayoutChangeEvent, LayoutRectangle, Pressable, StyleSheet, Text, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  SharedValue,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { getMoodIcon, SEASON_MOOD_COUNT } from '../../content/moodIcons';
import { getMoodChoices, MAX_MOODS, replaceMood, toggleMood } from '../../domain/journal';
import { layoutMoodPile, PileSpot } from '../../domain/moodPile';
import { Phase } from '../../domain/types';
import { colors, durations, maxFontScale, opacities, radii, shadows, sizes, spacing, springs, typography } from '../../theme';
import Icon from '../Icon';
import MoodIcon from '../MoodIcon';
import { activateProps, haptics, hiddenProps } from '../ui';
import { t } from '../../i18n';

interface MoodBubbleProps {
  id: string;
  onPress?: () => void; // only in a slot: the mood is picked, and a tap takes it back out
}

export function MoodBubble({ id, onPress }: MoodBubbleProps) {
  const label = getMoodIcon(id)?.label ?? id;
  const bubble = (
    <View style={styles.bubble}>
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
    <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ selected: true }} onPress={onPress}>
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

// The circles moods go into. Tapping a filled one takes it back out. While a mood is dragged
// over the row, the slot it would land in grows a little (`target`); `wiggle` shakes the row.
function MoodSlots({
  moods,
  target,
  wiggle,
  onRemove,
}: {
  moods: string[];
  target: SharedValue<number>;
  wiggle: SharedValue<number>;
  onRemove: (id: string) => void;
}) {
  const rowStyle = useAnimatedStyle(() => ({ transform: [{ translateX: wiggle.value }] }));
  return (
    <Animated.View style={[styles.slots, rowStyle]}>
      {Array.from({ length: MAX_MOODS }, (_, i) => (
        <Slot key={i} index={i} id={moods[i]} target={target} onRemove={onRemove} />
      ))}
    </Animated.View>
  );
}

const TARGET_SCALE = 1.12;

function Slot({
  index,
  id,
  target,
  onRemove,
}: {
  index: number;
  id: string | undefined;
  target: SharedValue<number>;
  onRemove: (id: string) => void;
}) {
  const style = useAnimatedStyle(() => ({
    transform: [{ scale: withSpring(target.value === index ? TARGET_SCALE : 1, springs.snappy) }],
  }));
  return (
    <Animated.View style={[styles.slot, style]}>
      {id ? <MoodBubble id={id} onPress={() => onRemove(id)} /> : <View style={styles.emptySlot} />}
    </Animated.View>
  );
}

// Where the slots are, in the pile's coordinates (the row is above the pile, so y is negative).
// Read by the drag worklet.
interface DropZone {
  x: number;
  y: number;
  width: number;
  height: number;
  slotCenters: number[]; // x of each slot's centre
}

interface MoodBoardProps {
  moods: string[];
  skyPhase: Phase | 'late' | undefined; // the picked sky decides which moods come first
  seed: string; // the page's date: the pile keeps its shape all day
  onChange: (moods: string[]) => void;
}

// Slots on top, a messy pile of moods below. A mood goes into a slot by tap, or by dragging it
// anywhere onto the slot row; a drop elsewhere springs it back to its spot. Once the 4 slots
// are full, a mood dragged onto the row takes the place of the slot nearest to it.
export function MoodBoard({ moods, skyPhase, seed, onChange }: MoodBoardProps) {
  const [showAll, setShowAll] = useState(false);
  const [pileWidth, setPileWidth] = useState(0);
  const dropZone = useSharedValue<DropZone | null>(null);
  const target = useSharedValue(-1);
  const wiggle = useSharedValue(0);
  const [slotsLayout, setSlotsLayout] = useState<LayoutRectangle | null>(null);
  const [pileTop, setPileTop] = useState<number | null>(null);

  const pile = useMemo(() => {
    if (!pileWidth) return null;
    return layoutMoodPile(getMoodChoices(skyPhase, showAll), pileWidth, sizes.moodBubble, seed, SEASON_MOOD_COUNT);
  }, [pileWidth, seed, skyPhase, showAll]);

  const updateDropZone = (slots: LayoutRectangle | null, top: number | null) => {
    if (!slots || top === null) return;
    const margin = spacing.lg; // forgiving: close enough to the row counts
    dropZone.value = {
      x: slots.x - margin,
      y: slots.y - top - margin,
      width: slots.width + margin * 2,
      height: slots.height + margin * 2,
      slotCenters: Array.from(
        { length: MAX_MOODS },
        (_, i) => slots.x + sizes.moodSlot / 2 + i * (sizes.moodSlot + spacing.xl)
      ),
    };
  };
  const onSlotsLayout = (e: LayoutChangeEvent) => {
    const layout = e.nativeEvent.layout;
    setSlotsLayout(layout);
    updateDropZone(layout, pileTop);
  };
  const onPileLayout = (e: LayoutChangeEvent) => {
    const { y, width } = e.nativeEvent.layout;
    setPileTop(y);
    setPileWidth(width);
    updateDropZone(slotsLayout, y);
  };

  // The latest moods, kept by hand: two taps landing in the same breath (a second finger, a
  // double event) must build on each other, not on the last render's snapshot (pain test MIN-8).
  const moodsRef = useRef(moods);
  moodsRef.current = moods; // the prop catches up with what onChange asked for
  const applyMoods = (next: string[]) => {
    moodsRef.current = next;
    onChange(next);
  };

  const isFull = moods.length >= MAX_MOODS;
  const tap = (id: string) => {
    if (moodsRef.current.length >= MAX_MOODS && !moodsRef.current.includes(id)) {
      // Nowhere to put it: the slots shake, and the hint says how to swap.
      const step = spacing.xs;
      wiggle.value = withSequence(
        withTiming(-step, { duration: durations.fast / 3 }),
        withRepeat(withTiming(step, { duration: durations.fast / 2 }), 3, true),
        withTiming(0, { duration: durations.fast / 3 })
      );
      return;
    }
    applyMoods(toggleMood(moodsRef.current, id));
  };
  const drop = (id: string, slot: number) => {
    if (moodsRef.current.includes(id)) return;
    haptics.light();
    const current = moodsRef.current;
    applyMoods(current.length >= MAX_MOODS ? replaceMood(current, slot, id) : [...current, id]);
  };

  return (
    <View>
      <View onLayout={onSlotsLayout} style={styles.slotsWrap}>
        <MoodSlots moods={moods} target={target} wiggle={wiggle} onRemove={(id) => applyMoods(toggleMood(moodsRef.current, id))} />
      </View>

      <View style={styles.dropHint} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <Icon name="arrow-up-left" size={sizes.iconMd} color={colors.handInk} />
        <Text style={typography.handButton}>{isFull ? t('journal.moods.dropToSwap') : t('journal.moods.dropHere')}</Text>
      </View>

      <View onLayout={onPileLayout} style={[styles.pile, pile && { height: pile.height }]}>
        {pile?.spots.map((spot, i) => (
          <PileBubble
            key={spot.id}
            spot={spot}
            index={i}
            picked={moods.includes(spot.id)}
            nextSlot={isFull ? -1 : moods.length}
            dropZone={dropZone}
            target={target}
            onTap={tap}
            onDrop={drop}
          />
        ))}
      </View>

      {!showAll && (
        <Pressable accessibilityRole="button" onPress={() => setShowAll(true)} hitSlop={spacing.sm} style={styles.more}>
          <Text style={typography.handButton}>{t('journal.moods.more')}</Text>
        </Pressable>
      )}
    </View>
  );
}

interface PileBubbleProps {
  spot: PileSpot;
  index: number;
  picked: boolean;
  nextSlot: number; // the empty slot a drop fills, or -1 when full (a drop swaps the nearest)
  dropZone: SharedValue<DropZone | null>;
  target: SharedValue<number>;
  onTap: (id: string) => void;
  onDrop: (id: string, slot: number) => void;
}

const DRAG_LIFT = 1.12;

function PileBubble({ spot, index, picked, nextSlot, dropZone, target, onTap, onDrop }: PileBubbleProps) {
  const dx = useSharedValue(0);
  const dy = useSharedValue(0);
  const scale = useSharedValue(1);
  const dragging = useSharedValue(false);
  const held = useSharedValue(false); // a finger is on it, moving or not
  const half = sizes.moodBubble / 2;
  const label = getMoodIcon(spot.id)?.label ?? spot.id;

  // The slot a drop right now would land in, or -1 off the row.
  const slotUnder = (tx: number, ty: number) => {
    'worklet';
    const zone = dropZone.value;
    if (!zone) return -1;
    const cx = spot.x + tx + half;
    const cy = spot.y + ty + half;
    if (cx < zone.x || cx > zone.x + zone.width || cy < zone.y || cy > zone.y + zone.height) return -1;
    if (nextSlot !== -1) return nextSlot;
    let nearest = 0;
    zone.slotCenters.forEach((x, i) => {
      if (Math.abs(x - cx) < Math.abs(zone.slotCenters[nearest] - cx)) nearest = i;
    });
    return nearest;
  };

  const pan = Gesture.Pan()
    .enabled(!picked)
    .minDistance(4)
    .onBegin(() => {
      held.value = true;
    })
    .onStart(() => {
      dragging.value = true;
      scale.value = withSpring(DRAG_LIFT, springs.snappy);
    })
    .onUpdate((e) => {
      dx.value = e.translationX;
      dy.value = e.translationY;
      target.value = slotUnder(e.translationX, e.translationY);
    })
    .onEnd(() => {
      const slot = slotUnder(dx.value, dy.value);
      if (slot !== -1) {
        // It lives in the slot now; its spot in the pile pops back, faded.
        dx.value = 0;
        dy.value = 0;
        scale.value = 0.6;
        scale.value = withSpring(1, springs.snappy);
        scheduleOnRN(onDrop, spot.id, slot);
      } else {
        dx.value = withSpring(0, springs.soft);
        dy.value = withSpring(0, springs.soft);
        scale.value = withSpring(1, springs.snappy);
      }
    })
    .onFinalize(() => {
      held.value = false;
      dragging.value = false;
      target.value = -1;
    });
  const tap = Gesture.Tap().onEnd(() => {
    scheduleOnRN(onTap, spot.id);
  });

  const animatedStyle = useAnimatedStyle(() => ({
    zIndex: dragging.value ? 100 : index,
    transform: [{ translateX: dx.value }, { translateY: dy.value }, { scale: scale.value }, { rotate: `${spot.rotate}deg` }],
  }));
  // The mood's name floats above it from the touch until it's let go, level whatever the bubble's tilt.
  const nameStyle = useAnimatedStyle(() => ({
    opacity: withTiming(held.value || dragging.value ? 1 : 0, { duration: durations.fast }),
  }));

  // A picked mood is read in its slot: its faded copy here is hidden from screen readers, or
  // TalkBack read it twice (TEST_FINDINGS E10).
  return (
    <GestureDetector gesture={Gesture.Race(pan, tap)}>
      <Animated.View
        accessible
        accessibilityRole="button"
        accessibilityLabel={label}
        {...hiddenProps(picked)}
        {...activateProps(() => onTap(spot.id))}
        style={[styles.pileSpot, { left: spot.x, top: spot.y }, animatedStyle]}
      >
        <Animated.View
          style={[styles.dragName, { transform: [{ rotate: `${-spot.rotate}deg` }] }, nameStyle]}
        >
          <View style={styles.namePill} testID={`mood-name-${spot.id}`}>
            <Text style={typography.handButton} numberOfLines={1} maxFontSizeMultiplier={maxFontScale.pill}>
              {label}
            </Text>
          </View>
        </Animated.View>
        <View style={[styles.bubble, picked && styles.dimmed]}>
          <MoodIcon id={spot.id} />
        </View>
      </Animated.View>
    </GestureDetector>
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
  dimmed: { opacity: opacities.dimmed },
  row: { flexDirection: 'row', gap: spacing.lg },
  slotsWrap: { alignSelf: 'flex-start' },
  slots: { flexDirection: 'row', gap: spacing.xl },
  slot: { width: sizes.moodSlot, height: sizes.moodSlot, alignItems: 'center', justifyContent: 'center' },
  emptySlot: {
    width: sizes.moodSlot,
    height: sizes.moodSlot,
    borderRadius: radii.pill,
    borderWidth: sizes.sketchStroke,
    borderColor: colors.sketch,
  },
  dropHint: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-end',
    gap: spacing.xs,
    marginTop: spacing.md,
    marginBottom: spacing.sm,
  },
  pile: { minHeight: sizes.moodBubble },
  pileSpot: { position: 'absolute' },
  // Wider than the bubble and centred on it, just above.
  dragName: {
    pointerEvents: 'none',
    position: 'absolute',
    bottom: sizes.moodBubble + spacing.xs,
    left: -sizes.moodBubble,
    right: -sizes.moodBubble,
    alignItems: 'center',
  },
  // On a white pill, or it ran into the stickers around it (tester T7).
  namePill: {
    backgroundColor: colors.surfaceSolid,
    borderRadius: radii.pill,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    ...shadows.paper,
  },
  more: { alignSelf: 'center', marginTop: spacing.lg },
});
