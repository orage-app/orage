import { ReactNode } from 'react';
import { StyleProp, StyleSheet, Text, View, ViewStyle } from 'react-native';
import { colors, radii, sizes, spacing, typography } from '../../theme';
import Icon, { IconName } from '../Icon';
import PressableScale from './PressableScale';

export function Card({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[styles.card, style]}>{children}</View>;
}

// 1pt line between rows, never after the last one. color: on a tinted card, where grey looks dull.
export function Divider({ inset = true, color }: { inset?: boolean; color?: string }) {
  return <View style={[styles.divider, inset && styles.dividerInset, color !== undefined && { backgroundColor: color }]} />;
}

// Renders a list of rows with dividers between them.
export function RowList<T>({ items, keyOf, render }: { items: T[]; keyOf: (item: T) => string; render: (item: T) => ReactNode }) {
  return (
    <>
      {items.map((item, i) => (
        <View key={keyOf(item)}>
          {i > 0 && <Divider inset={false} />}
          {render(item)}
        </View>
      ))}
    </>
  );
}

interface RowProps {
  label: string;
  value?: string;
  note?: string;
  icon?: IconName;
  valueColor?: string;
  labelColor?: string;
  chevron?: boolean; // defaults to true when the row is tappable
  onPress?: () => void;
  accessibilityLabel?: string;
  right?: ReactNode; // a control at the end of the row (a Toggle), instead of the value
}

// A 52pt card row: [icon] label (+ note) … value › (or … [control])
export function Row({ label, value, note, icon, valueColor, labelColor, chevron, onPress, accessibilityLabel, right }: RowProps) {
  const showChevron = chevron ?? !!onPress;
  const content = (
    <>
      {icon && <Icon name={icon} />}
      <View style={styles.rowFill}>
        <Text style={[typography.body, labelColor && { color: labelColor }]}>{label}</Text>
        {note && <Text style={typography.label}>{note}</Text>}
      </View>
      {value && <Text style={[typography.body, { color: valueColor ?? colors.textSecondary }]}>{value}</Text>}
      {right}
      {showChevron && <Icon name="chevron-right" size={sizes.iconSm} color={colors.textTertiary} />}
    </>
  );

  if (!onPress) return <View style={styles.row}>{content}</View>;
  return (
    <PressableScale
      style={styles.row}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? [label, value].filter(Boolean).join(', ')}
    >
      {content}
    </PressableScale>
  );
}

export const cardStyles = StyleSheet.create({
  row: {
    minHeight: sizes.rowHeight,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
  },
});

const styles = StyleSheet.create({
  card: { backgroundColor: colors.surface, borderRadius: radii.card, overflow: 'hidden' },
  divider: { height: sizes.hairline, backgroundColor: colors.divider },
  dividerInset: { marginHorizontal: spacing.lg },
  row: { ...cardStyles.row, paddingVertical: spacing.md },
  rowFill: { flex: 1, gap: spacing.xs },
});
