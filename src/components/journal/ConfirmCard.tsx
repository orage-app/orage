import { Modal, StyleSheet, Text, View } from 'react-native';
import { colors, radii, spacing, typography } from '../../theme';
import HandButton from './HandButton';

interface ConfirmCardProps {
  visible: boolean;
  message: string;
  confirmLabel: string;
  cancelLabel: string;
  onConfirm: () => void;
  onCancel: () => void;
}

// In-app confirm (Alert has no buttons on web).
export default function ConfirmCard({ visible, message, confirmLabel, cancelLabel, onConfirm, onCancel }: ConfirmCardProps) {
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onCancel}>
      <View style={styles.scrim}>
        <View style={styles.card}>
          <Text style={[typography.prompt, styles.message]}>{message}</Text>
          <View style={styles.actions}>
            <HandButton label={cancelLabel} tone="quiet" onPress={onCancel} />
            <HandButton label={confirmLabel} onPress={onConfirm} />
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  scrim: {
    flex: 1,
    justifyContent: 'center',
    padding: spacing.section,
    backgroundColor: colors.scrim,
  },
  card: {
    backgroundColor: colors.paper,
    borderRadius: radii.card,
    padding: spacing.xxl,
    gap: spacing.xxl,
  },
  message: { textAlign: 'center' },
  // The buttons wrap when they don't fit side by side (French labels are longer, TEST_FINDINGS P13).
  actions: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: spacing.md },
});
