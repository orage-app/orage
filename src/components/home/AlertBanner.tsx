import { useRef } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { BottomSheetModal } from '@gorhom/bottom-sheet';
import { colors, radii, sizes, spacing, typography } from '../../theme';
import Icon, { IconName } from '../Icon';
import { Button, haptics, PressableScale, SheetModal } from '../ui';

export interface BannerAction {
  title: string; // sheet heading, e.g. "Has a storm started?"
  hint: string;
  confirmLabel: string; // "It started"
  onConfirm: () => void;
}

interface AlertBannerProps {
  icon: IconName;
  message: string;
  action: BannerAction;
}

// Rounded pill under the season title: today's sky news, with "Update ›" opening a small sheet
// that confirms a storm started or stopped (a tap on the banner alone never changes anything).
export default function AlertBanner({ icon, message, action }: AlertBannerProps) {
  const sheetRef = useRef<BottomSheetModal>(null);

  const confirm = () => {
    haptics.success();
    action.onConfirm();
    sheetRef.current?.dismiss();
  };

  return (
    <>
      <PressableScale
        style={styles.banner}
        onPress={() => sheetRef.current?.present()}
        accessibilityRole="button"
        accessibilityLabel={`${message}. Update`}
      >
        <Icon name={icon} />
        <Text style={[typography.bodyStrong, styles.message]} numberOfLines={2} maxFontSizeMultiplier={1.3}>
          {message}
        </Text>
        <View style={styles.action}>
          <Text style={[typography.body, styles.actionText]} maxFontSizeMultiplier={1.3}>
            Update
          </Text>
          <Icon name="chevron-right" size={sizes.iconSm} color={colors.textSecondary} />
        </View>
      </PressableScale>

      <SheetModal sheetRef={sheetRef}>
        <View style={styles.sheetText}>
          <Text style={typography.cardTitle}>{action.title}</Text>
          <Text style={[typography.body, styles.hint]}>{action.hint}</Text>
        </View>
        <Button label={action.confirmLabel} onPress={confirm} />
        <Button variant="link" label="Not now" onPress={() => sheetRef.current?.dismiss()} />
      </SheetModal>
    </>
  );
}

const styles = StyleSheet.create({
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    minHeight: sizes.bannerHeight,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.lg,
    borderRadius: radii.pill,
    backgroundColor: colors.surface,
  },
  message: { flex: 1 },
  action: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs / 2 },
  actionText: { fontFamily: typography.label.fontFamily, color: colors.textSecondary },
  sheetText: { gap: spacing.sm },
  hint: { color: colors.textSecondary },
});
