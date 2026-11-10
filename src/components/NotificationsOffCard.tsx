import { StyleSheet, Text, View } from 'react-native';
import { REMINDER_OFFER_COPY } from '../domain/reminders';
import { colors, spacing, typography } from '../theme';
import { t } from '../i18n';
import Icon from './Icon';
import { Button, Card } from './ui';

// The "Notifications are off" card, for once the phone has refused its prompt and only its
// settings can allow it again: Home's offer, the journal nudge sheet and Settings render this one
// component, so they cannot drift apart (pain test MAJ-1 grew out of that drift).
export default function NotificationsOffCard({
  openSettings,
  notNow,
  withIcon = false,
}: {
  openSettings: () => void;
  notNow?: () => void; // the offers' way out; Settings' card has none
  withIcon?: boolean; // Home's offer keeps its storm icon beside the title
}) {
  const { title, body } = REMINDER_OFFER_COPY.refused;
  return (
    <Card style={styles.card}>
      {withIcon ? (
        <View style={styles.heading}>
          <Icon name="cloud-lightning" />
          <Text style={[typography.bodyStrong, styles.title]}>{title}</Text>
        </View>
      ) : (
        <Text style={typography.bodyStrong}>{title}</Text>
      )}
      <Text style={[typography.body, styles.body]}>{body}</Text>
      <View style={styles.actions}>
        <Button label={t('reminders.openSettings')} onPress={openSettings} compact />
        {notNow && <Button label={t('common.notNow')} variant="link" onPress={notNow} />}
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
