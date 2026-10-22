import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Icon, { IconName } from '../components/Icon';
import {
  Card,
  Divider,
  FadeInView,
  InkOnSky,
  PressableScale,
  ScreenTitle,
  ScrollScreen,
  SectionHeader,
  SegmentedControl,
  SkyHeader,
} from '../components/ui';
import { getStageLabel } from '../domain/phaseContent';
import { PhaseTip } from '../domain/types';
import { useTodayStatus } from '../hooks/useTodayStatus';
import { MessageKey, t } from '../i18n';
import { colors, fontFamilies, sizes, spacing, typography } from '../theme';

type Section = 'overview' | 'eat' | 'move' | 'plan';
type TipSection = Exclude<Section, 'overview'>;

const SECTIONS: Section[] = ['overview', 'eat', 'move', 'plan'];
const sectionOptions = () => SECTIONS.map((value) => ({ value, label: t(`season.section.${value}`) }));

// The title sits where Home's does, below its wordmark and journal button row, so it doesn't jump between tabs.
const TITLE_TOP = spacing.xl + sizes.journalButton - spacing.sm + spacing.xxl;

const TIP_SECTIONS: TipSection[] = ['eat', 'move', 'plan'];
const TIP_ICONS: Record<TipSection, IconName> = { eat: 'utensils', move: 'activity', plan: 'target' };
const tipTitle = (section: TipSection) => t(`season.section.${section}`);
// The card heading, its first words in italic: "*What to* eat".
const heading = (key: 'overview' | TipSection) => ({
  lead: t(`season.heading.${key}.lead` as MessageKey),
  rest: t(`season.heading.${key}.rest` as MessageKey),
});

// A card's serif heading with its first words in italic ("*What to* eat"), an optional label under it.
function CardHeading({ lead, rest, label }: { lead: string; rest: string; label?: string }) {
  return (
    <View style={styles.cardHeading}>
      <Text style={typography.cardTitle}>
        <Text style={styles.italic}>{lead}</Text> {rest}
      </Text>
      {label && <Text style={typography.label}>{label}</Text>}
    </View>
  );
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
      topPadding={TITLE_TOP}
      reveal
      backdrop={
        <SkyHeader
          painting={today.painting}
          season={today.seasonKey}
          height={sizes.skyHeaderHeightShort}
          veil="wash"
        />
      }
    >
      <InkOnSky>
        <ScreenTitle variant="display" title={today.seasonName} subtitle={today.subtitle} showDot />
      </InkOnSky>

      <View style={styles.tabs}>
        <SegmentedControl options={sectionOptions()} value={section} onChange={pickSection} />
      </View>

      {/* Keyed by section so each tab fades in when picked. */}
      <FadeInView key={section} play={sectionPicked} style={styles.body}>
        {section === 'overview' ? (
          // One card: what's happening, then today's tips, each row opening its tab.
          <Card>
            <CardHeading {...heading('overview')} label={getStageLabel(today.season.stage, content.phase)} />
            <Divider />
            <View style={styles.paragraphs}>
              <Text style={[typography.body, styles.secondaryText]}>{content.overview.summary}</Text>
              <Text style={[typography.body, styles.secondaryText]}>{daily.overviewText}</Text>
            </View>
            <Divider />
            <View style={styles.tipRows}>
              {TIP_SECTIONS.map((key) => (
                <PressableScale
                  key={key}
                  style={styles.tipRow}
                  onPress={() => pickSection(key)}
                  accessibilityRole="button"
                  accessibilityLabel={`${tipTitle(key)}: ${todaysTips[key].text}`}
                  accessibilityHint={t('season.opensTab', { tab: tipTitle(key) })}
                >
                  <Icon name={TIP_ICONS[key]} />
                  <View style={styles.tipText}>
                    <Text style={typography.bodyStrong}>{tipTitle(key)}</Text>
                    <Text style={[typography.body, styles.secondaryText]}>{todaysTips[key].text}</Text>
                  </View>
                  <Icon name="chevron-right" size={sizes.iconSm} color={colors.textTertiary} />
                </PressableScale>
              ))}
            </View>
          </Card>
        ) : (
          <TipSectionView section={section} intro={content.intro[section]} today={todaysTips[section]} allTips={content[section]} />
        )}
      </FadeInView>
    </ScrollScreen>
  );
}

interface TipSectionViewProps {
  section: TipSection;
  intro: string;
  today: PhaseTip;
  allTips: PhaseTip[];
}

function TipSectionView({ section, intro, today, allTips }: TipSectionViewProps) {
  // The rest of the season in rotation order, starting with tomorrow's tip.
  const start = allTips.findIndex((tip) => tip.id === today.id);
  const others = allTips.map((_, i) => allTips[(start + 1 + i) % allTips.length]).slice(0, -1);

  return (
    <>
      <Text style={[typography.body, styles.secondaryText]}>{intro}</Text>

      <View style={styles.group}>
        <SectionHeader label={t('date.today')} />
        <Card style={styles.todayCard}>
          <Icon name={TIP_ICONS[section]} />
          <View style={styles.tipText}>
            <Text style={typography.bodyStrong}>{today.text}</Text>
            <Text style={[typography.body, styles.secondaryText]}>{today.detail}</Text>
          </View>
        </Card>
      </View>

      {others.length > 0 && (
        <View style={styles.group}>
          <SectionHeader label={t('season.alsoThisSeason')} />
          {/* Like Home's "Today's forecast": a serif heading over plain rows (the landing page's Advice card). */}
          <Card>
            <CardHeading {...heading(section)} />
            <Divider />
            <View style={styles.otherList}>
              {others.map((tip) => (
                <View key={tip.id} style={styles.otherRow}>
                  <Text style={typography.bodyStrong}>{tip.text}</Text>
                  <Text style={[typography.body, styles.secondaryText]}>{tip.detail}</Text>
                </View>
              ))}
            </View>
          </Card>
        </View>
      )}
    </>
  );
}

const styles = StyleSheet.create({
  tabs: { marginTop: spacing.section, alignItems: 'flex-start' }, // the pill hugs its labels
  body: { gap: spacing.xxl },
  group: { gap: spacing.md },
  secondaryText: { color: colors.textSecondary },
  paragraphs: { gap: spacing.md, padding: spacing.lg },
  tipRows: { gap: spacing.lg, padding: spacing.lg },
  tipRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  todayCard: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.md, padding: spacing.lg },
  tipText: { flex: 1, gap: spacing.xs / 2 },
  cardHeading: { gap: spacing.xs / 2, paddingHorizontal: spacing.lg, paddingTop: spacing.lg, paddingBottom: spacing.md },
  italic: { fontFamily: fontFamilies.serifItalic },
  otherList: { gap: spacing.lg, padding: spacing.lg },
  otherRow: { gap: spacing.xs / 2 },
});
