import { StyleSheet } from 'react-native';
import { Button, Card, Stepper } from '../../components/ui';
import { LengthKind, LENGTH_BOUNDS, stepLength } from '../../domain/settings';
import { spacing } from '../../theme';

interface LengthPickerProps {
  kind: LengthKind;
  value: number;
  onChange: (days: number) => void;
  varies?: boolean;
  onVaries?: () => void;
}

// A length's stepper (bigger steps on long cycles, stepLength). The cycle's also offers
// "It varies a lot" as a plain link under the card, like the storm step's "I'm not sure of the exact
// day" (TEST_FINDINGS P2): the stepper then reads "It varies", and a tap on it picks a number again.
export default function LengthPicker({ kind, value, onChange, varies = false, onVaries }: LengthPickerProps) {
  const { min, max } = LENGTH_BOUNDS[kind];
  return (
    <>
      <Card style={styles.card}>
        <Stepper
          value={varies ? 'It varies' : `${value} days`}
          onMinus={() => onChange(stepLength(kind, value, -1))}
          onPlus={() => onChange(stepLength(kind, value, 1))}
          minusDisabled={value <= min}
          plusDisabled={value >= max}
          minusLabel="Fewer days"
          plusLabel="More days"
        />
      </Card>
      {onVaries && <Button variant="link" label="It varies a lot" onPress={onVaries} />}
    </>
  );
}

const styles = StyleSheet.create({
  card: { paddingTop: spacing.lg },
});
