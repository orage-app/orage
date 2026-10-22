import { StyleSheet, Text, View } from 'react-native';
import { colors, maxFontScale, opacities, radii, sizes, spacing, typography } from '../../theme';
import Icon, { IconName } from '../Icon';
import PressableScale from './PressableScale';
import { t } from '../../i18n';

interface StepperProps {
  value: string;
  onMinus: () => void;
  onPlus: () => void;
  minusDisabled?: boolean;
  plusDisabled?: boolean;
  minusLabel?: string;
  plusLabel?: string;
}

// ‹ value › under a card row, to nudge a length or a date one step at a time.
export default function Stepper({ value, onMinus, onPlus, minusDisabled, plusDisabled, minusLabel, plusLabel }: StepperProps) {
  return (
    <View style={styles.stepper}>
      <StepButton icon="chevron-left" label={minusLabel ?? t('stepper.less')} onPress={onMinus} disabled={!!minusDisabled} />
      <Text
        style={[typography.bodyStrong, styles.value]}
        accessibilityLiveRegion="polite"
        maxFontSizeMultiplier={maxFontScale.pill}
      >
        {value}
      </Text>
      <StepButton icon="chevron-right" label={plusLabel ?? t('stepper.more')} onPress={onPlus} disabled={!!plusDisabled} />
    </View>
  );
}

function StepButton({ icon, label, onPress, disabled }: { icon: IconName; label: string; onPress: () => void; disabled: boolean }) {
  return (
    <PressableScale
      onPress={onPress}
      disabled={disabled}
      hitSlop={spacing.sm}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      style={[styles.button, disabled && styles.disabled]}
    >
      <Icon name={icon} size={sizes.iconSm} />
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  stepper: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xxl,
    paddingBottom: spacing.lg,
  },
  button: {
    width: sizes.journalButton,
    height: sizes.segmentHeight + spacing.sm,
    borderRadius: radii.pill,
    backgroundColor: colors.divider,
    alignItems: 'center',
    justifyContent: 'center',
  },
  disabled: { opacity: opacities.dimmed },
  value: { minWidth: sizes.journalButton * 2, textAlign: 'center' },
});
