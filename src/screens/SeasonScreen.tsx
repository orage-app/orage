import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import Icon, { IconName } from '../components/Icon';
import {
  Card,
  Chip,
  IconTile,
  PressableScale,
  RowList,
  ScreenTitle,
  ScrollScreen,
  SectionHeader,
  SkyHeader,
  UnderlineTabs,
} from '../components/ui';
import { getStageLabel } from '../domain/phaseContent';
import { PhaseTip, PhaseTraitKind } from '../domain/types';
import { useTodayStatus } from '../hooks/useTodayStatus';
import { colors, durations, radii, sizes, spacing, typography } from '../theme';

type Section = 'overview' | 'eat' | 'move' | 'plan';
type TipSection = Exclude<Section, 'overview'>;

const SECTIONS: { value: Section; label: string }[] = [
  { value: 'overview', label: 'Overview' },
  { value: 'eat', label: 'Eat' },
  { value: 'move', label: 'Move' },
  { value: 'plan', label: 'Plan' },
];

const TRAIT_STYLE: Record<PhaseTraitKind, { icon: IconName; background: string }> = {
  energy: { icon: 'zap', background: colors.chipEnergy },
  focus: { icon: 'lightbulb', background: colors.chipFocus },
  mood: { icon: 'smile', background: colors.chipMood },
};

const TIP_STYLE: Record<TipSection, { title: string; icon: IconName; tile: string; color: string }> = {
  eat: { title: 'Eat', icon: 'utensils', tile: colors.tileEat, color: colors.tileEatIcon },
  move: { title: 'Move', icon: 'activity', tile: colors.tileMove, color: colors.tileMoveIcon },
  plan: { title: 'Plan', icon: 'calendar', tile: colors.tilePlan, color: colors.tilePlanIcon },
};

function SectionIcon({ section }: { section: TipSection }) {
  const { icon, tile, color } = TIP_STYLE[section];
  return <IconTile icon={icon} background={tile} color={color} />;
}

export default function SeasonScreen() {
  const today = useTodayStatus();
  const [section, setSection] = useState<Section>('overview');
  // The body fades on a tab change only; on first render it's part of the screen's reveal.
  const [sectionPicked, setSectionPicked] = useState(false);
  const pickSection = (next: Section) => {
    setSectionPicked(true);
    setSection(next);
  };

  // RootNavigator only shows MainTabs once onboarding has set settings + a current cycle.
  if (!today) return null;
  const { daily } = today;
  const { content } = daily;
  const todaysTips: Record<TipSection, PhaseTip> = { eat: daily.eatTip, move: daily.moveTip, plan: daily.planTip };

  return (
    <ScrollScreen
      gradient={today.gradient}
      reveal
      backdrop={
        <SkyHeader
          referenceDay={today.status.referenceDay}
          season={today.seasonKey}
          gradient={today.gradient}
          height={sizes.skyHeaderHeightShort}
        />
      }
    >
      <ScreenTitle variant="display" title={today.seasonName} subtitle={today.subtitle} showDot />

      <View style={styles.tabs}>
        <UnderlineTabs options={SECTIONS} value={section} onChange={pickSection} />
      </View>

      {/* Keyed by section so each tab fades in when picked. */}
      <Animated.View key={section} entering={sectionPicked ? FadeIn.duration(durations.base) : undefined} style={styles.body}>
        {section === 'overview' ? (
          <>
            <View style={styles.group}>
              <SectionHeader label={`What's happening · ${getStageLabel(today.season.stage, content.displayName)}`} />
              <Text style={[typography.body, styles.secondaryText]}>{content.overview.summary}</Text>
              <Text style={[typography.body, styles.secondaryText]}>{daily.overviewText}</Text>
            </View>

            <View style={styles.chips}>
              {content.traits.map((trait) => (
                <Chip
                  key={trait.id}
                  icon={TRAIT_STYLE[trait.kind].icon}
                  label={trait.label}
                  background={TRAIT_STYLE[trait.kind].background}
                />
              ))}
            </View>

            <View style={styles.group}>
              {(Object.keys(TIP_STYLE) as TipSection[]).map((key) => (
                <PressableScale
                  key={key}
                  style={styles.tipCard}
                  onPress={() => pickSection(key)}
                  accessibilityRole="button"
                  accessibilityLabel={`${TIP_STYLE[key].title}: ${todaysTips[key].text}`}
                  accessibilityHint={`Opens the ${TIP_STYLE[key].title} tab`}
                >
                  <SectionIcon section={key} />
                  <View style={styles.tipText}>
                    <Text style={typography.bodyStrong}>{TIP_STYLE[key].title}</Text>
                    <Text style={[typography.body, styles.secondaryText]}>{todaysTips[key].text}</Text>
                  </View>
                  <Icon name="chevron-right" size={sizes.iconSm} color={colors.textTertiary} />
                </PressableScale>
              ))}
            </View>
          </>
        ) : (
          <TipSectionView section={section} today={todaysTips[section]} allTips={content[section]} />
        )}
      </Animated.View>
    </ScrollScreen>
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
        <SectionHeader label="Today" />
        <Card style={styles.todayCard}>
          <SectionIcon section={section} />
          <View style={styles.tipText}>
            <Text style={typography.bodyStrong}>{today.text}</Text>
            <Text style={[typography.body, styles.secondaryText]}>{today.detail}</Text>
          </View>
        </Card>
      </View>

      {others.length > 0 && (
        <View style={styles.group}>
          <SectionHeader label="Also this season" />
          <Card>
            <RowList
              items={others}
              keyOf={(tip) => tip.id}
              render={(tip) => (
                <View style={styles.otherRow}>
                  <Text style={typography.bodyStrong}>{tip.text}</Text>
                  <Text style={[typography.body, styles.secondaryText]}>{tip.detail}</Text>
                </View>
              )}
            />
          </Card>
        </View>
      )}
    </>
  );
}

const styles = StyleSheet.create({
  tabs: { marginTop: spacing.section }, // below the sky, as in the mockup
  body: { gap: spacing.xxl },
  group: { gap: spacing.md },
  secondaryText: { color: colors.textSecondary },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  tipCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.lg,
    padding: spacing.md,
    backgroundColor: colors.surface,
    borderRadius: radii.card,
  },
  todayCard: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.lg, padding: spacing.lg },
  tipText: { flex: 1, gap: spacing.xs / 2 },
  otherRow: { gap: spacing.xs / 2, paddingVertical: spacing.md + spacing.xs / 2, paddingHorizontal: spacing.lg },
});
