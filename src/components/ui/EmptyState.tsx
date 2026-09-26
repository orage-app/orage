import { StyleSheet, Text, View } from 'react-native';
import { colors, sizes, spacing, typography } from '../../theme';
import Icon, { IconName } from '../Icon';

// A quiet line of copy under a small sky icon, where a list has nothing to show yet.
export default function EmptyState({ icon = 'cloud', text }: { icon?: IconName; text: string }) {
  return (
    <View style={styles.empty}>
      <Icon name={icon} size={sizes.iconLg} color={colors.iconMuted} />
      <Text style={[typography.body, styles.text]}>{text}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  empty: { alignItems: 'center', gap: spacing.sm, paddingVertical: spacing.xxl, paddingHorizontal: spacing.xxl },
  text: { color: colors.textSecondary, textAlign: 'center' },
});
