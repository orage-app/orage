import { ReactNode, RefObject, useCallback, useEffect, useState } from 'react';
import { StyleSheet } from 'react-native';
import {
  BottomSheetBackdrop,
  BottomSheetBackdropProps,
  BottomSheetModal,
  BottomSheetView,
} from '@gorhom/bottom-sheet';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useHardwareBack } from '../../hooks/useHardwareBack';
import { colors, radii, shadows, sizes, spacing } from '../../theme';
import { useOpenSheets } from './openSheets';

interface SheetModalProps {
  sheetRef: RefObject<BottomSheetModal | null>;
  children: ReactNode;
  onDismiss?: () => void; // once it's gone, however it was closed
}

// A small sheet sized to its content, over a soft scrim. Open with sheetRef.current?.present().
// Android's back closes it while it's open.
export default function SheetModal({ sheetRef, children, onDismiss }: SheetModalProps) {
  const insets = useSafeAreaInsets();
  const [open, setOpen] = useState(false);
  useHardwareBack(open, () => sheetRef.current?.dismiss());
  // Counted while up, so the screens behind are hidden from screen readers (HiddenBehindSheets).
  useEffect(() => {
    if (!open) return;
    useOpenSheets.getState().opened();
    return () => useOpenSheets.getState().closed();
  }, [open]);
  const renderBackdrop = useCallback(
    (props: BottomSheetBackdropProps) => (
      <BottomSheetBackdrop {...props} appearsOnIndex={0} disappearsOnIndex={-1} opacity={1} style={[props.style, styles.scrim]} />
    ),
    []
  );

  return (
    <BottomSheetModal
      ref={sheetRef}
      enableDynamicSizing
      backdropComponent={renderBackdrop}
      backgroundStyle={styles.background}
      handleIndicatorStyle={styles.grabber}
      style={shadows.soft}
      onChange={(index) => setOpen(index >= 0)}
      onDismiss={() => {
        setOpen(false);
        onDismiss?.();
      }}
    >
      <BottomSheetView style={[styles.content, { paddingBottom: insets.bottom + spacing.xxl }]}>{children}</BottomSheetView>
    </BottomSheetModal>
  );
}

export const sheetStyles = StyleSheet.create({
  background: { backgroundColor: colors.sheetTint, borderTopLeftRadius: radii.sheet, borderTopRightRadius: radii.sheet },
  grabber: {
    width: sizes.grabber.width,
    height: sizes.grabber.height,
    borderRadius: radii.pill,
    backgroundColor: colors.grabber,
  },
});

const styles = StyleSheet.create({
  ...sheetStyles,
  scrim: { backgroundColor: colors.scrim },
  content: { gap: spacing.lg, paddingHorizontal: sizes.screenGutter, paddingTop: spacing.md },
});
