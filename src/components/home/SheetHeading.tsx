import { StyleSheet, Text, View } from 'react-native';
import { colors, spacing, typography } from '../../theme';

// A sheet's title, with an optional line under it.
export default function SheetHeading({ title, hint }: { title: string; hint?: string }) {
  return (
    <View style={styles.heading}>
      <Text style={typography.cardTitle}>{title}</Text>
      {hint && <Text style={[typography.body, styles.hint]}>{hint}</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  heading: { gap: spacing.sm },
  hint: { color: colors.textSecondary },
});
