import { useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { BottomSheetModal } from '@gorhom/bottom-sheet';
import Svg, { Line } from 'react-native-svg';
import { formatSeasonSubtitle } from '../../domain/phaseContent';
import { colors, spacing, typography } from '../../theme';
import { t } from '../../i18n';
import { SheetModal } from '../ui';
import SheetHeading from './SheetHeading';

interface SeasonTitleProps {
  title: string; // "Spring", or "Between seasons"
  phaseLabel: string; // "Follicular"
  dayText: string; // "Day 10 of 28"
  explanation: string; // the season's overview summary
}

const DOT_GAP = 4;
const LINE_HEIGHT = 3;

// Home's title on the sky. The season's own name ("Follicular") has a dotted underline and opens a
// small sheet explaining the season (tester feedback T5): testers didn't know what those names meant.
// The underline is drawn, because Android ignores textDecorationStyle (always a solid line).
export default function SeasonTitle({ title, phaseLabel, dayText, explanation }: SeasonTitleProps) {
  const sheetRef = useRef<BottomSheetModal>(null);
  const [width, setWidth] = useState(0);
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
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={phaseLabel}
          accessibilityHint={t('home.seasonExplainHint')}
          hitSlop={spacing.md}
          onPress={() => sheetRef.current?.present()}
        >
          <Text style={styles.subtitle} onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
            {phaseLabel}
          </Text>
          {width > 0 && (
            <Svg width={width} height={LINE_HEIGHT} style={styles.dots}>
              <Line
                x1={1}
                x2={width - 1}
                y1={LINE_HEIGHT / 2}
                y2={LINE_HEIGHT / 2}
                stroke={colors.textSecondary}
                strokeWidth={1.5}
                strokeLinecap="round"
                strokeDasharray={`0 ${DOT_GAP}`}
              />
            </Svg>
          )}
        </Pressable>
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
  dots: { marginTop: -1 },
});
