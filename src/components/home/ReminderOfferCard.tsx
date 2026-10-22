import { StyleSheet, Text, View } from 'react-native';
import { REMINDER_OFFER_COPY } from '../../domain/reminders';
import { ReminderOfferState } from '../../hooks/useReminderOffer';
import { colors, spacing, typography } from '../../theme';
import Icon from '../Icon';
import { Button, Card } from '../ui';
import { t } from '../../i18n';

// Home's one-time offer of the storm reminders, until it's answered (Turn on or Not now). Home
// mounts it only while the offer is visible.
export default function ReminderOfferCard({ refused, turnOn, notNow, openSettings }: ReminderOfferState) {
  const { title, body } = refused ? REMINDER_OFFER_COPY.refused : REMINDER_OFFER_COPY.storm;

  return (
    <Card style={styles.card}>
      <View style={styles.heading}>
        <Icon name="cloud-lightning" />
        <Text style={[typography.bodyStrong, styles.title]}>{title}</Text>
      </View>
      <Text style={[typography.body, styles.body]}>{body}</Text>
      <View style={styles.actions}>
        <Button label={refused ? t('reminders.openSettings') : t('reminders.turnOn')} onPress={refused ? openSettings : turnOn} compact />
        <Button label={t('common.notNow')} variant="link" onPress={notNow} />
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { padding: spacing.lg, gap: spacing.sm },
  heading: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  title: { flex: 1 },
  body: { color: colors.textSecondary },
  actions: { flexDirection: 'row', alignItems: 'center', gap: spacing.xl, marginTop: spacing.sm },
});
