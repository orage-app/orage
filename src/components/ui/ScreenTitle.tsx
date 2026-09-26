import { StyleSheet, Text, View } from 'react-native';
import { colors, spacing, typography } from '../../theme';
import AccentDot from './AccentDot';

interface ScreenTitleProps {
  title: string;
  subtitle?: string;
  variant?: 'display' | 'title';
  showDot?: boolean; // the small sun-orange "today" dot after the subtitle
}

export default function ScreenTitle({ title, subtitle, variant = 'title', showDot = false }: ScreenTitleProps) {
  return (
    <View style={styles.header}>
      <Text style={typography[variant]} accessibilityRole="header">
        {title}
      </Text>
      {subtitle && (
        <View style={styles.subtitleRow}>
          <Text style={[typography.label, styles.subtitle, variant === 'display' && styles.onSky]}>{subtitle}</Text>
          {showDot && <AccentDot />}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  header: { gap: spacing.xs },
  subtitleRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  subtitle: { fontSize: typography.body.fontSize, color: colors.textTertiary },
  // The display title sits on the sky art, where the pale grey would get lost.
  onSky: { color: colors.textSecondary },
});
