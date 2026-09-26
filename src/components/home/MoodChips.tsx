import { StyleSheet, View } from 'react-native';
import { ChipKind, DayChip } from '../../domain/weather';
import { spacing } from '../../theme';
import { IconName } from '../Icon';
import { Chip } from '../ui';

const CHIP_ICONS: Record<ChipKind, IconName> = { energy: 'zap', focus: 'lightbulb', mood: 'smile' };

// Today in three words (energy · focus · mood), purely informative.
export default function MoodChips({ chips }: { chips: DayChip[] }) {
  return (
    <View style={styles.row} accessibilityLabel={chips.map((c) => c.word).join(', ')}>
      {chips.map((chip) => (
        <Chip key={chip.kind} variant="glow" icon={CHIP_ICONS[chip.kind]} label={chip.word} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', justifyContent: 'center', flexWrap: 'wrap', gap: spacing.sm },
});
