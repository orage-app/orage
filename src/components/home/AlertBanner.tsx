import { Fragment, ReactNode, useEffect, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { BottomSheetModal } from '@gorhom/bottom-sheet';
import { colors, maxFontScale, radii, sizes, spacing, typography } from '../../theme';
import Icon, { IconName } from '../Icon';
import { PressableScale, SheetModal } from '../ui';

interface AlertBannerProps {
  icon: IconName;
  message: string;
  note?: string; // a quieter second line (how firm the storm's day is)
  // The "Update" sheet's content (StormSheet); close() dismisses the sheet. fromSignal: opened by
  // openSignal (a storm reminder) rather than a tap.
  renderSheet: (close: () => void, fromSignal: boolean) => ReactNode;
  openSignal?: number; // each new value opens the sheet (a storm reminder was tapped)
}

// What TalkBack / VoiceOver reads: the message, the note, then the action, each closed by one full
// stop (the copy may already end with one: "…longer than usual." read as "usual.. Update").
export function getBannerLabel(message: string, note?: string): string {
  const sentence = (text: string) => (/[.?!…]$/.test(text) ? text : `${text}.`);
  const parts = note ? [message, note] : [message];
  return [...parts.map(sentence), 'Update'].join(' ');
}

// Rounded pill under the season title: today's sky news, with "Update" opening a small sheet
// asking what's going on: a storm or light rain (a tap on the banner alone never changes anything).
export default function AlertBanner({ icon, message, note, renderSheet, openSignal }: AlertBannerProps) {
  const sheetRef = useRef<BottomSheetModal>(null);
  const [fromSignal, setFromSignal] = useState(false);
  // Each opening starts the content afresh, even over an open sheet (a reminder tapped while the
  // Update sheet is up goes straight to the storm step).
  const [opening, setOpening] = useState(0);
  const open = (signal: boolean) => {
    setFromSignal(signal);
    setOpening((n) => n + 1);
    sheetRef.current?.present();
  };

  useEffect(() => {
    if (openSignal) open(true);
  }, [openSignal]);

  return (
    <>
      <PressableScale
        style={styles.banner}
        onPress={() => open(false)}
        accessibilityRole="button"
        accessibilityLabel={getBannerLabel(message, note)}
      >
        <Icon name={icon} />
        <View style={styles.text}>
          <Text style={typography.bodyStrong} numberOfLines={2} maxFontSizeMultiplier={maxFontScale.pill}>
            {message}
          </Text>
          {note && (
            <Text style={[typography.body, styles.note]} numberOfLines={2} maxFontSizeMultiplier={maxFontScale.pill}>
              {note}
            </Text>
          )}
        </View>
        <Text style={[typography.body, styles.actionText]} maxFontSizeMultiplier={maxFontScale.pill}>
          Update
        </Text>
      </PressableScale>

      <SheetModal sheetRef={sheetRef}>
        <Fragment key={opening}>{renderSheet(() => sheetRef.current?.dismiss(), fromSignal)}</Fragment>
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
  text: { flex: 1 },
  note: { color: colors.textSecondary },
  actionText: { fontFamily: typography.label.fontFamily, color: colors.textSecondary },
});
