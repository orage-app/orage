import { ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { colors, spacing, typography } from '../../theme';

interface SheetHeadingProps {
  title: string;
  hint?: string;
  right?: ReactNode; // a quiet action on the title's line (e.g. "Delete")
}

// A sheet's title, with an optional line under it.
export default function SheetHeading({ title, hint, right }: SheetHeadingProps) {
  return (
    <View style={styles.heading}>
      <View style={styles.titleRow}>
        <Text style={[typography.cardTitle, styles.title]}>{title}</Text>
        {right}
      </View>
      {hint && <Text style={[typography.body, styles.hint]}>{hint}</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  heading: { gap: spacing.sm },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  title: { flex: 1 },
  hint: { color: colors.textSecondary },
});
