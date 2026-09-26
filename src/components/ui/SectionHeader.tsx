import { ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { spacing, typography } from '../../theme';

interface SectionHeaderProps {
  label: string;
  variant?: 'label' | 'section'; // small grey label ("Next 3 Days") or bold heading ("Today's forecast")
  right?: ReactNode; // e.g. a SegmentedControl on the same row
  inset?: boolean; // align with the text inside cards
}

export default function SectionHeader({ label, variant = 'label', right, inset = false }: SectionHeaderProps) {
  return (
    <View style={[styles.row, inset && styles.inset]}>
      <Text style={[typography[variant], variant === 'label' && right ? styles.labelWithControl : null]}>{label}</Text>
      {right}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.md },
  inset: { paddingHorizontal: spacing.lg },
  labelWithControl: { fontSize: typography.body.fontSize },
});
