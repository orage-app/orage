import { useImperativeHandle, useMemo, useRef, useState } from 'react';
import { FlatList, StyleSheet, Text, View, ViewToken } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { addDays, monthBounds } from '../../domain/dateMath';
import { ForecastDay, PhaseGroup } from '../../domain/forecast';
import { colors, maxFontScale, radii, sizes, spacing, typography } from '../../theme';
import { Divider } from '../ui';
import ForecastDayRow from './ForecastDayRow';
import { ForecastViewProps, useForecastRange } from './forecastView';
import { groupDatesLabel, journalLink } from './labels';
import { isHighlightSeason } from './seasonTint';

// Every item has a fixed height, given to the list up front (getItemLayout): it never measures a
// row while scrolling, so a fast scroll can't leave half-drawn groups or misplaced headers.
const HEADER_HEIGHT = sizes.forecastFeedHeader;
const ROW_HEIGHT = sizes.hairline + sizes.rowHeight; // the divider on top, then the row
const GROUP_GAP = spacing.lg; // under a group's last row, before the next header

type Item =
  | { type: 'header'; key: string; group: PhaseGroup }
  | { type: 'row'; key: string; group: PhaseGroup; day: ForecastDay; last: boolean };

// Stays the same for a group's whole life, so its header keeps its place.
function groupKey(group: PhaseGroup): string {
  const first = group.days[0];
  return `${group.phase}-${addDays(first.date, -(first.cycleDay - 1))}`;
}

function itemHeight(item: Item): number {
  if (item.type === 'header') return HEADER_HEIGHT;
  return ROW_HEIGHT + (item.last ? GROUP_GAP : 0);
}

// The Forecast as a feed: the whole range (past and forecast) built once, opened on today. Nothing
// is added while scrolling, so nothing above the rows on screen ever moves (adding the past above
// them made the list jump and drop rows on Android). Each group is a card: its header, pinned
// while its days scroll, over its rows.
export default function ForecastFeed(props: ForecastViewProps) {
  const { logsByDate, todayISO, earliest, latest, onOpenDay, onTodayVisibleChange, ref } = props;
  const insets = useSafeAreaInsets();
  const list = useRef<FlatList<Item>>(null);

  const groups = useForecastRange(props, monthBounds(earliest).firstISO, monthBounds(latest).lastISO);
  const { items, offsets, stickyIndices, todayIndex } = useMemo(() => {
    const items: Item[] = [];
    for (const group of groups) {
      items.push({ type: 'header', key: groupKey(group), group });
      group.days.forEach((day, i) =>
        items.push({ type: 'row', key: day.date, group, day, last: i === group.days.length - 1 })
      );
    }
    const offsets: number[] = [];
    let y = 0;
    for (const item of items) {
      offsets.push(y);
      y += itemHeight(item);
    }
    const stickyIndices = items.flatMap((item, i) => (item.type === 'header' ? [i] : []));
    const todayIndex = items.findIndex((item) => item.type === 'row' && item.day.isToday);
    return { items, offsets, stickyIndices, todayIndex };
  }, [groups]);

  // viewOffset leaves room for the pinned header above today's row.
  const goToToday = (animated: boolean) => {
    if (todayIndex !== -1) list.current?.scrollToIndex({ index: todayIndex, viewOffset: HEADER_HEIGHT, animated });
  };
  useImperativeHandle(ref, () => ({ goToToday: () => goToToday(true) }));

  // The list opens on today's row, less a header so its group's header pins above it rather than
  // over it. Given as the first offset rather than scrolled to once laid out, so it holds even when
  // the screen is built out of sight (Home preloads it). initialScrollIndex draws the rows there.
  const [openingOffset] = useState(() => ({ x: 0, y: Math.max(0, (offsets[todayIndex] ?? 0) - HEADER_HEIGHT) }));

  // Stable across renders (FlatList refuses a new one), so it reads the latest callback.
  const visibility = useRef(onTodayVisibleChange);
  visibility.current = onTodayVisibleChange;
  const onViewableItemsChanged = useRef(({ viewableItems }: { viewableItems: ViewToken<Item>[] }) => {
    visibility.current(viewableItems.some((v) => v.item?.type === 'row' && v.item.day.isToday));
  }).current;

  return (
    <FlatList
      ref={list}
      data={items}
      keyExtractor={(item) => item.key}
      getItemLayout={(_, index) => ({ length: itemHeight(items[index]), offset: offsets[index], index })}
      stickyHeaderIndices={stickyIndices}
      initialScrollIndex={todayIndex !== -1 ? todayIndex : undefined}
      contentOffset={openingOffset}
      renderItem={({ item }) => {
        const phase = item.group.phase;
        // The top edge of the group's card, solid, so the rows slide under it once it's pinned.
        if (item.type === 'header') {
          return (
            <View style={[styles.header, { backgroundColor: colors.phaseTint[phase] }]}>
              <Text style={[typography.label, styles.headerText]} maxFontSizeMultiplier={maxFontScale.pill} numberOfLines={1}>
                {groupDatesLabel(item.group)}
              </Text>
            </View>
          );
        }
        // Winter and summer cards are tinted: white lines between their rows, darker quiet text.
        const onTint = isHighlightSeason(phase);
        return (
          <View style={item.last && styles.lastRowSlot}>
            <View
              style={[styles.row, onTint && { backgroundColor: colors.phaseTint[phase] }, item.last && styles.rowLast]}
            >
              <Divider inset={false} color={onTint ? colors.surfaceSolid : undefined} />
              <ForecastDayRow
                day={item.day}
                link={journalLink(item.day.date, todayISO, logsByDate)}
                onTint={onTint}
                onPress={onOpenDay}
              />
            </View>
          </View>
        );
      }}
      onViewableItemsChanged={onViewableItemsChanged}
      viewabilityConfig={{ itemVisiblePercentThreshold: 50 }}
      initialNumToRender={12}
      maxToRenderPerBatch={20}
      showsVerticalScrollIndicator={false}
      style={styles.list}
      contentContainerStyle={{ paddingBottom: insets.bottom + sizes.screenBottomPadding }}
    />
  );
}

const styles = StyleSheet.create({
  // The list is as wide as its cards and clips its top corners like a card's, so rows sliding under
  // a pinned header never show in the header's rounded corners.
  list: {
    marginHorizontal: sizes.screenGutter,
    overflow: 'hidden',
    borderTopLeftRadius: radii.card,
    borderTopRightRadius: radii.card,
  },
  // Each group reads as one card: its header on top in the season's colour, then its rows, white
  // or tinted too for winter and summer (seasonTint.ts). Solid colours rather than `surface`, so
  // nothing shows through the pinned header.
  header: {
    height: HEADER_HEIGHT,
    justifyContent: 'flex-end',
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.sm,
    borderTopLeftRadius: radii.card,
    borderTopRightRadius: radii.card,
  },
  // Every header is tinted, so its text takes the darker grey.
  headerText: { color: colors.textSecondary },
  row: { height: ROW_HEIGHT, overflow: 'hidden', backgroundColor: colors.surfaceSolid },
  rowLast: { borderBottomLeftRadius: radii.card, borderBottomRightRadius: radii.card },
  lastRowSlot: { height: ROW_HEIGHT + GROUP_GAP },
});
