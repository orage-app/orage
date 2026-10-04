import { ReactNode, useEffect, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { BottomSheetModal } from '@gorhom/bottom-sheet';
import { colors, maxFontScale, radii, sizes, spacing, typography } from '../../theme';
import Icon, { IconName } from '../Icon';
import { PressableScale, SheetModal } from '../ui';

interface AlertBannerProps {
  icon: IconName;
  message: string;
  // The "Update" sheet's content (StormSheet); close() dismisses the sheet. fromSignal: opened by
  // openSignal (a storm reminder) rather than a tap.
  renderSheet: (close: () => void, fromSignal: boolean) => ReactNode;
  openSignal?: number; // each new value opens the sheet (a storm reminder was tapped)
}

// Rounded pill under the season title: today's sky news, with "Update ›" opening a small sheet
// asking what's going on: a storm or light rain (a tap on the banner alone never changes anything).
export default function AlertBanner({ icon, message, renderSheet, openSignal }: AlertBannerProps) {
  const sheetRef = useRef<BottomSheetModal>(null);
  const [fromSignal, setFromSignal] = useState(false);

  useEffect(() => {
    if (!openSignal) return;
    setFromSignal(true);
    sheetRef.current?.present();
  }, [openSignal]);

  return (
    <>
      <PressableScale
        style={styles.banner}
        onPress={() => {
          setFromSignal(false);
          sheetRef.current?.present();
        }}
        accessibilityRole="button"
        accessibilityLabel={`${message}. Update`}
      >
        <Icon name={icon} />
        <Text style={[typography.bodyStrong, styles.message]} numberOfLines={2} maxFontSizeMultiplier={maxFontScale.pill}>
          {message}
        </Text>
        <View style={styles.action}>
          <Text style={[typography.body, styles.actionText]} maxFontSizeMultiplier={maxFontScale.pill}>
            Update
          </Text>
          <Icon name="chevron-right" size={sizes.iconSm} color={colors.textSecondary} />
        </View>
      </PressableScale>

      <SheetModal sheetRef={sheetRef}>{renderSheet(() => sheetRef.current?.dismiss(), fromSignal)}</SheetModal>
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
});
