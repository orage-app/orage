import { useRef } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { BottomSheetModal } from '@gorhom/bottom-sheet';
import { formatSeasonSubtitle } from '../../domain/phaseContent';
import { colors, spacing, typography } from '../../theme';
import { t } from '../../i18n';
import { SheetModal } from '../ui';
import DottedWord from './DottedWord';
import SheetHeading from './SheetHeading';

interface SeasonTitleProps {
  title: string; // "Spring", or "Between seasons"
  phaseLabel: string; // "Follicular"
  dayText: string; // "Day 10 of 28"
  explanation: string; // the season's overview summary
}

// Home's title on the sky. The season's own name ("Follicular") has a dotted underline and opens a
// small sheet explaining the season (tester feedback T5): testers didn't know what those names meant.
export default function SeasonTitle({ title, phaseLabel, dayText, explanation }: SeasonTitleProps) {
  const sheetRef = useRef<BottomSheetModal>(null);
  const subtitle = formatSeasonSubtitle(phaseLabel, dayText);
  const at = subtitle.indexOf(phaseLabel);
  const before = at > 0 ? subtitle.slice(0, at) : '';
  const after = at >= 0 ? subtitle.slice(at + phaseLabel.length) : '';

  return (
    <View style={styles.header}>
      <Text style={typography.display} accessibilityRole="header">
        {title}
      </Text>
      <View style={styles.subtitleRow}>
        {before !== '' && <Text style={styles.subtitle}>{before}</Text>}
        <DottedWord
          word={phaseLabel}
          textStyle={styles.subtitle}
          accessibilityHint={t('home.seasonExplainHint')}
          onPress={() => sheetRef.current?.present()}
        />
        {after !== '' && <Text style={styles.subtitle}>{after}</Text>}
      </View>
      <SheetModal sheetRef={sheetRef}>
        <SheetHeading title={phaseLabel} hint={explanation} />
      </SheetModal>
    </View>
  );
}

const styles = StyleSheet.create({
  header: { gap: spacing.xs },
  subtitleRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'flex-start' },
  // Same as ScreenTitle's subtitle on the sky (display variant).
  subtitle: { ...typography.label, fontSize: typography.body.fontSize, color: colors.textSecondary },
});
