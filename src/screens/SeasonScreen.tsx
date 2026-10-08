import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import Icon, { IconName } from '../components/Icon';
import {
  Card,
  Chip,
  PressableScale,
  RowList,
  ScreenTitle,
  ScrollScreen,
  SectionHeader,
  SegmentedControl,
  SkyHeader,
} from '../components/ui';
import { getStageLabel } from '../domain/phaseContent';
import { PhaseTip, PhaseTraitKind } from '../domain/types';
import { useTodayStatus } from '../hooks/useTodayStatus';
import { colors, durations, sizes, spacing, typography } from '../theme';

type Section = 'overview' | 'eat' | 'move' | 'plan';
type TipSection = Exclude<Section, 'overview'>;

const SECTIONS: { value: Section; label: string }[] = [
  { value: 'overview', label: 'Overview' },
  { value: 'eat', label: 'Eat' },
  { value: 'move', label: 'Move' },
  { value: 'plan', label: 'Plan' },
];

// The title sits where Home's does, below its wordmark and journal button row, so it doesn't jump between tabs.
const TITLE_TOP = spacing.xl + sizes.journalButton - spacing.sm + spacing.xxl;

const TRAIT_ICON: Record<PhaseTraitKind, IconName> = { energy: 'zap', focus: 'lightbulb', mood: 'smile' };

const TIP_SECTIONS: TipSection[] = ['eat', 'move', 'plan'];
const TIP_TITLE: Record<TipSection, string> = { eat: 'Eat', move: 'Move', plan: 'Plan' };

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
      topPadding={TITLE_TOP}
      reveal
      backdrop={
        <SkyHeader
          painting={today.painting}
          season={today.seasonKey}
          gradient={today.gradient}
          height={sizes.skyHeaderHeightShort}
        />
      }
    >
      <ScreenTitle variant="display" title={today.seasonName} subtitle={today.subtitle} showDot />

      <View style={styles.tabs}>
        <SegmentedControl options={SECTIONS} value={section} onChange={pickSection} fill />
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
                <Chip key={trait.id} icon={TRAIT_ICON[trait.kind]} label={trait.label} />
              ))}
            </View>

            {/* One card like Home's "Today's forecast"; each row opens its tab. */}
            <Card>
              <RowList
                items={TIP_SECTIONS}
                keyOf={(key) => key}
                render={(key) => (
                  <PressableScale
                    style={styles.tipRow}
                    onPress={() => pickSection(key)}
                    accessibilityRole="button"
                    accessibilityLabel={`${TIP_TITLE[key]}: ${todaysTips[key].text}`}
                    accessibilityHint={`Opens the ${TIP_TITLE[key]} tab`}
                  >
                    <View style={styles.tipText}>
                      <Text style={typography.bodyStrong}>{TIP_TITLE[key]}</Text>
                      <Text style={[typography.body, styles.secondaryText]}>{todaysTips[key].text}</Text>
                    </View>
                    <Icon name="chevron-right" size={sizes.iconSm} color={colors.textTertiary} />
                  </PressableScale>
                )}
              />
            </Card>
          </>
        ) : (
          <TipSectionView today={todaysTips[section]} allTips={content[section]} />
        )}
      </Animated.View>
    </ScrollScreen>
  );
}

interface TipSectionViewProps {
  today: PhaseTip;
  allTips: PhaseTip[];
}

function TipSectionView({ today, allTips }: TipSectionViewProps) {
  // The rest of the season in rotation order, starting with tomorrow's tip.
  const start = allTips.findIndex((tip) => tip.id === today.id);
  const others = allTips.map((_, i) => allTips[(start + 1 + i) % allTips.length]).slice(0, -1);

  return (
    <>
      <View style={styles.group}>
        <SectionHeader label="Today" />
        <Card style={styles.todayCard}>
          <Text style={typography.cardTitle}>{today.text}</Text>
          <Text style={[typography.body, styles.secondaryText]}>{today.detail}</Text>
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
  tipRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.md + spacing.xs / 2,
    paddingHorizontal: spacing.lg,
  },
  todayCard: { gap: spacing.sm, padding: spacing.lg },
  tipText: { flex: 1, gap: spacing.xs / 2 },
  otherRow: { gap: spacing.xs / 2, paddingVertical: spacing.md + spacing.xs / 2, paddingHorizontal: spacing.lg },
});
