import { StyleSheet, Text, View } from 'react-native';
import { addDays, daysBetween, formatMonthDay } from '../../domain/dateMath';
import { MISSED_LOG_COPY, MissedLogQuestion } from '../../domain/missedLog';
import { colors, spacing, typography } from '../../theme';
import Icon from '../Icon';
import { Button, Card } from '../ui';

interface MissedLogCardProps {
  question: MissedLogQuestion;
  onAdd: () => void; // opens the storm calendar on the likely day
  onKeep: () => void; // "No, it was just long": never asked about this cycle again
}

// Your cycles' question about a cycle about 2× or 3× the usual (domain/missedLog.ts): a storm
// that was never logged, or a long one? Shown until answered.
export default function MissedLogCard({ question, onAdd, onKeep }: MissedLogCardProps) {
  const { cycleStart, nextStart } = question;
  return (
    <Card style={styles.card}>
      <View style={styles.heading}>
        <Icon name="cloud-lightning" />
        <Text style={[typography.bodyStrong, styles.title]}>{MISSED_LOG_COPY.title}</Text>
      </View>
      <Text style={[typography.body, styles.body]}>
        {MISSED_LOG_COPY.body(
          formatMonthDay(cycleStart),
          formatMonthDay(addDays(nextStart, -1)), // the cycle's last day
          daysBetween(cycleStart, nextStart)
        )}
      </Text>
      <View style={styles.actions}>
        <Button label={MISSED_LOG_COPY.add} onPress={onAdd} compact />
        <Button label={MISSED_LOG_COPY.keep} variant="link" onPress={onKeep} />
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
