import { StyleSheet, Text, View } from 'react-native';
import { colors, spacing, typography } from '../../theme';

interface ScreenTitleProps {
  title: string;
  subtitle?: string;
  variant?: 'display' | 'title';
}

export default function ScreenTitle({ title, subtitle, variant = 'title' }: ScreenTitleProps) {
  return (
    <View style={styles.header}>
      <Text style={typography[variant]} accessibilityRole="header">
        {title}
      </Text>
      {subtitle && (
        <Text style={[typography.label, styles.subtitle, variant === 'display' && styles.onSky]}>{subtitle}</Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  header: { gap: spacing.xs },
  subtitle: { fontSize: typography.body.fontSize, color: colors.textTertiary },
  // The display title sits on the sky art, where the pale grey would get lost.
  onSky: { color: colors.textSecondary },
});
