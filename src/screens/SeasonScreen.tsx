import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { getEffectiveAverages } from '../domain/cycleStats';
import { getCycleStatus } from '../domain/cycleStatus';
import { daysBetween, toISODate } from '../domain/dateMath';
import { getDailyPhaseContent, getPhaseLabel, getSeasonDay, getStageLabel } from '../domain/phaseContent';
import { PhaseTip, PhaseTraitKind } from '../domain/types';
import { useCycleStore } from '../store/cycleStore';
import { colors, radii, sizes, spacing, typography } from '../theme';

type Section = 'overview' | 'eat' | 'move' | 'plan';
type TipSection = Exclude<Section, 'overview'>;

const SECTIONS: { key: Section; label: string }[] = [
  { key: 'overview', label: 'Overview' },
  { key: 'eat', label: 'Eat' },
  { key: 'move', label: 'Move' },
  { key: 'plan', label: 'Plan' },
];

// Placeholder glyphs until the Lucide icons land in the polish pass.
const TRAIT_STYLE: Record<PhaseTraitKind, { glyph: string; background: string }> = {
  energy: { glyph: '⚡', background: colors.chipEnergy },
  focus: { glyph: '🧠', background: colors.chipFocus },
  mood: { glyph: '💬', background: colors.chipMood },
};

const TIP_STYLE: Record<TipSection, { title: string; glyph: string; tile: string; icon: string }> = {
  eat: { title: 'Eat', glyph: '🍴', tile: colors.tileEat, icon: colors.tileEatIcon },
  move: { title: 'Move', glyph: '〰', tile: colors.tileMove, icon: colors.tileMoveIcon },
  plan: { title: 'Plan', glyph: '📅', tile: colors.tilePlan, icon: colors.tilePlanIcon },
};

export default function SeasonScreen() {
  const insets = useSafeAreaInsets();
  const settings = useCycleStore((s) => s.settings);
  const currentCycle = useCycleStore((s) => s.currentCycle);
  const history = useCycleStore((s) => s.history);
  const [section, setSection] = useState<Section>('overview');

  // RootNavigator only shows MainTabs once onboarding has set settings + a current cycle.
  if (!settings || !currentCycle) return null;

  const todayISO = toISODate(new Date());
  const averages = getEffectiveAverages(history, currentCycle.periodStartDate, settings);
  const status = getCycleStatus(settings, currentCycle, history);
  const season = getSeasonDay(status, averages.periodLength);
  const daily = getDailyPhaseContent(season.phase, season.dayWithinPhase, season.stage);
  const { content } = daily;

  const cycleDayNumber = daysBetween(currentCycle.periodStartDate, todayISO) + 1;
  const dayText =
    cycleDayNumber <= averages.cycleLength ? `Day ${cycleDayNumber} of ${averages.cycleLength}` : `Day ${cycleDayNumber}`;

  const todaysTips: Record<TipSection, PhaseTip> = { eat: daily.eatTip, move: daily.moveTip, plan: daily.planTip };

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={[styles.content, { paddingTop: insets.top + spacing.section }]}
    >
      <View style={styles.header}>
        <Text style={typography.display}>{season.betweenSeasons ? 'Between seasons' : content.displayName}</Text>
        <View style={styles.subtitleRow}>
          <Text style={[typography.label, styles.subtitle]}>
            {getPhaseLabel(season.phase)}  -  {dayText}
          </Text>
          <View style={styles.accentDot} />
        </View>
      </View>

      <View style={styles.tabs}>
        {SECTIONS.map(({ key, label }) => {
          const active = key === section;
          return (
            <Pressable key={key} style={styles.tab} onPress={() => setSection(key)}>
              <Text style={[typography.body, active ? styles.tabActive : styles.tabInactive]}>{label}</Text>
              <View style={[styles.tabUnderline, !active && styles.hidden]} />
            </Pressable>
          );
        })}
      </View>

      {section === 'overview' ? (
        <>
          <View style={styles.block}>
            <Text style={typography.label}>
              What's happening · {getStageLabel(season.stage, content.displayName)}
            </Text>
            <Text style={[typography.body, styles.secondaryText]}>{content.overview.summary}</Text>
            <Text style={[typography.body, styles.secondaryText]}>{daily.overviewText}</Text>
          </View>

          <View style={styles.chips}>
            {content.traits.map((trait) => (
              <View key={trait.id} style={[styles.chip, { backgroundColor: TRAIT_STYLE[trait.kind].background }]}>
                <Text style={styles.chipGlyph}>{TRAIT_STYLE[trait.kind].glyph}</Text>
                <Text style={typography.bodyStrong}>{trait.label}</Text>
              </View>
            ))}
          </View>

          <View style={styles.tipCards}>
            {(Object.keys(TIP_STYLE) as TipSection[]).map((key) => (
              <Pressable key={key} style={[styles.card, styles.tipCard]} onPress={() => setSection(key)}>
                <IconTile section={key} />
                <View style={styles.tipText}>
                  <Text style={typography.bodyStrong}>{TIP_STYLE[key].title}</Text>
                  <Text style={[typography.body, styles.secondaryText]}>{todaysTips[key].text}</Text>
                </View>
                <Text style={[typography.body, styles.chevron]}>›</Text>
              </Pressable>
            ))}
          </View>
        </>
      ) : (
        <TipSectionView
          section={section}
          today={todaysTips[section]}
          allTips={content[section]}
        />
      )}
    </ScrollView>
  );
}

function IconTile({ section }: { section: TipSection }) {
  const { glyph, tile, icon } = TIP_STYLE[section];
  return (
    <View style={[styles.iconTile, { backgroundColor: tile }]}>
      <Text style={[styles.tileGlyph, { color: icon }]}>{glyph}</Text>
    </View>
  );
}

interface TipSectionViewProps {
  section: TipSection;
  today: PhaseTip;
  allTips: PhaseTip[];
}

function TipSectionView({ section, today, allTips }: TipSectionViewProps) {
  // The rest of the season in rotation order, starting with tomorrow's tip.
  const start = allTips.findIndex((tip) => tip.id === today.id);
  const others = allTips.map((_, i) => allTips[(start + 1 + i) % allTips.length]).slice(0, -1);

  return (
    <>
      <View style={styles.group}>
        <Text style={typography.label}>Today</Text>
        <View style={[styles.card, styles.todayCard]}>
          <IconTile section={section} />
          <View style={styles.tipText}>
            <Text style={typography.bodyStrong}>{today.text}</Text>
            <Text style={[typography.body, styles.secondaryText]}>{today.detail}</Text>
          </View>
        </View>
      </View>

      {others.length > 0 && (
        <View style={styles.group}>
          <Text style={typography.label}>Also this season</Text>
          <View style={styles.card}>
            {others.map((tip, i) => (
              <View key={tip.id} style={[styles.otherRow, i < others.length - 1 && styles.rowDivider]}>
                <Text style={typography.bodyStrong}>{tip.text}</Text>
                <Text style={[typography.body, styles.secondaryText]}>{tip.detail}</Text>
              </View>
            ))}
          </View>
        </View>
      )}
    </>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { gap: spacing.xxl, paddingHorizontal: sizes.screenGutter, paddingBottom: 110 },
  header: { gap: spacing.xs },
  subtitleRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  subtitle: { fontSize: 15 },
  accentDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.accent },
  secondaryText: { color: colors.textSecondary },
  hidden: { opacity: 0 },
  tabs: { flexDirection: 'row', gap: spacing.xxl, marginTop: spacing.lg },
  tab: { gap: spacing.sm },
  tabActive: { color: colors.textPrimary },
  tabInactive: { color: colors.textTertiary },
  tabUnderline: {
    width: sizes.tabUnderline.width,
    height: sizes.tabUnderline.height,
    borderRadius: radii.pill,
    backgroundColor: colors.tabUnderline,
  },
  block: { gap: spacing.md },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs + 2,
    height: sizes.chipHeight,
    paddingHorizontal: spacing.md + 2,
    borderRadius: radii.pill,
  },
  chipGlyph: { fontSize: sizes.iconSm },
  tipCards: { gap: spacing.md },
  card: { backgroundColor: colors.surface, borderRadius: radii.card },
  tipCard: { flexDirection: 'row', alignItems: 'center', gap: spacing.lg, padding: spacing.md },
  todayCard: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.lg, padding: spacing.lg },
  tipText: { flex: 1, gap: 2 },
  chevron: { color: colors.textTertiary, fontSize: sizes.iconMd },
  iconTile: {
    width: sizes.iconTile,
    height: sizes.iconTile,
    borderRadius: radii.sketch,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tileGlyph: { fontSize: sizes.iconMd },
  group: { gap: spacing.md },
  otherRow: { gap: 2, paddingVertical: spacing.md + 2, paddingHorizontal: spacing.lg },
  rowDivider: { borderBottomWidth: sizes.hairline, borderBottomColor: colors.divider },
});
