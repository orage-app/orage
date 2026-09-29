import { useImperativeHandle, useMemo, useRef, useState } from 'react';
import { SectionList, StyleSheet, Text, View, ViewToken } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { addDays, daysBetween, monthBounds } from '../../domain/dateMath';
import { ForecastDay, ForecastPhase, PhaseGroup } from '../../domain/forecast';
import { colors, maxFontScale, radii, sizes, spacing, typography } from '../../theme';
import { Divider } from '../ui';
import ForecastDayRow from './ForecastDayRow';
import { ForecastViewProps, useForecastRange } from './forecastView';
import { groupDatesLabel, journalLink } from './labels';

// Days added each time the list reaches one of its ends.
const CHUNK_DAYS = 28;
// The list opens on the next few weeks and grows as it's scrolled, up to the last forecast month.
const FIRST_DAYS_AHEAD = 41;

interface Section {
  key: string;
  group: PhaseGroup;
  data: ForecastDay[];
}

// TEST, one colour treatment per season while we pick one:
// tint = the whole group card in its season's colour (winter, summer, between seasons),
// stripe = white card with a band down its left edge (spring), header = only the pinned header (autumn).
type Tint = 'tint' | 'stripe' | 'header';
const TINT_BY_PHASE: Record<ForecastPhase, Tint> = {
  menstrual: 'tint',
  follicular: 'stripe',
  ovulation: 'tint',
  luteal: 'header',
  late: 'tint',
};

function headerTint(phase: ForecastPhase) {
  const tint = colors.phaseTint[phase];
  return TINT_BY_PHASE[phase] === 'stripe' ? { borderLeftWidth: spacing.sm, borderLeftColor: tint } : { backgroundColor: tint };
}

function rowTint(phase: ForecastPhase) {
  const tint = colors.phaseTint[phase];
  if (TINT_BY_PHASE[phase] === 'stripe') return { borderLeftWidth: spacing.sm, borderLeftColor: tint };
  return TINT_BY_PHASE[phase] === 'tint' ? { backgroundColor: tint } : undefined;
}

// Stays the same while the range grows, so a group keeps its header when earlier days join it.
function groupKey(group: PhaseGroup): string {
  const first = group.days[0];
  return `${group.phase}-${addDays(first.date, -(first.cycleDay - 1))}`;
}

// The Forecast as a feed: today on top, the following weeks below, loaded as they're reached.
// The past loads above today step by step, keeping the rows on screen in place. The phase header
// of the days on screen stays pinned at the top.
export default function ForecastFeed(props: ForecastViewProps) {
  const { logsByDate, todayISO, earliest, latest, onOpenDay, onTodayVisibleChange, ref } = props;
  const insets = useSafeAreaInsets();
  const list = useRef<SectionList<ForecastDay, Section>>(null);
  const earliestISO = monthBounds(earliest).firstISO;
  const lastISO = monthBounds(latest).lastISO;
  const [fromISO, setFromISO] = useState(todayISO);
  const [toISO, setToISO] = useState(() => {
    const first = addDays(todayISO, FIRST_DAYS_AHEAD);
    return first > lastISO ? lastISO : first;
  });

  const groups = useForecastRange(props, fromISO, toISO);
  const sections = useMemo(
    () => groups.map((group): Section => ({ key: groupKey(group), group, data: group.days })),
    [groups]
  );

  const todayLocation = () => {
    for (let sectionIndex = 0; sectionIndex < sections.length; sectionIndex++) {
      const itemIndex = sections[sectionIndex].data.findIndex((d) => d.isToday);
      if (itemIndex !== -1) return { sectionIndex, itemIndex };
    }
    return null;
  };
  useImperativeHandle(ref, () => ({
    goToToday: () => {
      const location = todayLocation();
      // viewOffset leaves room for the pinned header above today's row.
      if (location) list.current?.scrollToLocation({ ...location, viewPosition: 0, viewOffset: sizes.forecastFeedHeader });
    },
  }));

  // The past loads only once the list is scrolled (or pulled down at the top), so opening the tab
  // shows today on top even where added rows can't keep their place (web).
  const scrolled = useRef(false);
  const loadEarlier = () => {
    if (fromISO <= earliestISO) return;
    const next = addDays(fromISO, -CHUNK_DAYS);
    setFromISO(next < earliestISO ? earliestISO : next);
  };
  const loadLater = () => {
    if (toISO >= lastISO) return;
    const next = addDays(toISO, CHUNK_DAYS);
    setToISO(next > lastISO ? lastISO : next);
  };

  // Stable across renders (FlatList refuses a new one), so it reads the latest callback.
  const visibility = useRef(onTodayVisibleChange);
  visibility.current = onTodayVisibleChange;
  const onViewableItemsChanged = useRef(({ viewableItems }: { viewableItems: ViewToken<ForecastDay>[] }) => {
    visibility.current(viewableItems.some((v) => v.item?.isToday));
  }).current;

  return (
    <SectionList
      ref={list}
      sections={sections}
      keyExtractor={(day) => day.date}
      stickySectionHeadersEnabled
      // The top edge of the group's card, solid, so the rows slide under it once it's pinned.
      renderSectionHeader={({ section }) => (
        <View style={[styles.header, headerTint(section.group.phase)]}>
          <Text style={typography.label} maxFontSizeMultiplier={maxFontScale.pill} numberOfLines={1}>
            {groupDatesLabel(section.group)}
          </Text>
        </View>
      )}
      renderItem={({ item, index, section }) => (
        <View style={[styles.row, rowTint(section.group.phase), index === section.data.length - 1 && styles.rowLast]}>
          <Divider inset={false} />
          <ForecastDayRow day={item} link={journalLink(item.date, todayISO, logsByDate)} onPress={onOpenDay} />
        </View>
      )}
      renderSectionFooter={() => <View style={styles.sectionGap} />}
      onScrollBeginDrag={(e) => {
        scrolled.current = true;
        if (e.nativeEvent.contentOffset.y <= 0) loadEarlier();
      }}
      onStartReached={() => scrolled.current && loadEarlier()}
      onStartReachedThreshold={0.5}
      onEndReached={loadLater}
      onEndReachedThreshold={0.5}
      // Days added above keep the rows on screen where they are, so today stays on top. Index 1:
      // anchor on the first row, not on its group's header, which moves up as earlier days join.
      maintainVisibleContentPosition={{ minIndexForVisible: 1 }}
      onViewableItemsChanged={onViewableItemsChanged}
      viewabilityConfig={{ itemVisiblePercentThreshold: 50 }}
      initialNumToRender={Math.min(daysBetween(fromISO, toISO) + 1, 16)}
      windowSize={9}
      showsVerticalScrollIndicator={false}
      contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + sizes.screenBottomPadding }]}
    />
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: sizes.screenGutter },
  // Each group reads as one card: its header on top, then its rows. Solid white rather than
  // `surface`, so nothing shows through the pinned header.
  header: {
    height: sizes.forecastFeedHeader,
    justifyContent: 'flex-end',
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.sm,
    borderTopLeftRadius: radii.card,
    borderTopRightRadius: radii.card,
    backgroundColor: colors.surfaceSolid,
  },
  row: { backgroundColor: colors.surfaceSolid },
  rowLast: { borderBottomLeftRadius: radii.card, borderBottomRightRadius: radii.card },
  sectionGap: { height: spacing.lg },
});
