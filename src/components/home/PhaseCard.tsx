import { StyleSheet, Text, View } from 'react-native';
import { DailyPhaseContent } from '../../domain/phaseContent';
import { colors, fontFamilies, radii, sizes, spacing, typography } from '../../theme';
import Icon from '../Icon';
import { Divider, PressableScale } from '../ui';
import { t } from '../../i18n';

interface PhaseCardProps {
  seasonName: string;
  phaseLabel: string;
  daily: DailyPhaseContent;
  onPress: () => void;
}

// "Today's forecast": the season with today's Eat / Move / Plan tips; opens the Season tab.
export default function PhaseCard({ seasonName, phaseLabel, daily, onPress }: PhaseCardProps) {
  const blocks = [
    { title: t('season.section.eat'), text: daily.eatTip.text },
    { title: t('season.section.move'), text: daily.moveTip.text },
    { title: t('season.section.plan'), text: daily.planTip.text },
  ];

  return (
    <PressableScale style={styles.card} onPress={onPress} accessibilityRole="button" accessibilityHint={t('home.opensSeason')}>
      <View style={styles.header}>
        <Text style={[typography.cardTitle, styles.title]}>
          {seasonName} · <Text style={styles.italic}>{phaseLabel}</Text>
        </Text>
        <Icon name="chevron-right" color={colors.textSecondary} />
      </View>
      <Divider inset={false} />
      <View style={styles.body}>
        {blocks.map((block) => (
          <View key={block.title} style={styles.block}>
            <Text style={typography.bodyStrong}>{block.title}</Text>
            <Text style={[typography.body, styles.text]}>{block.text}</Text>
          </View>
        ))}
      </View>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: colors.surface, borderRadius: radii.card, paddingHorizontal: spacing.lg, paddingBottom: spacing.lg },
  header: { flexDirection: 'row', alignItems: 'center', minHeight: sizes.rowHeight + spacing.xs },
  title: { flex: 1 },
  italic: { fontFamily: fontFamilies.serifItalic },
  body: { gap: spacing.lg, paddingTop: spacing.lg, paddingHorizontal: spacing.sm },
  block: { gap: spacing.xs / 2 },
  text: { color: colors.textSecondary },
});
