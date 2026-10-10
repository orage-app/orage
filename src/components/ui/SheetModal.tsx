import { ReactNode, RefObject, useCallback } from 'react';
import { StyleSheet } from 'react-native';
import {
  BottomSheetBackdrop,
  BottomSheetBackdropProps,
  BottomSheetModal,
  BottomSheetView,
} from '@gorhom/bottom-sheet';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, radii, shadows, sizes, spacing } from '../../theme';

interface SheetModalProps {
  sheetRef: RefObject<BottomSheetModal | null>;
  children: ReactNode;
  onDismiss?: () => void; // once it's gone, however it was closed
}

// A small sheet sized to its content, over a soft scrim. Open with sheetRef.current?.present().
export default function SheetModal({ sheetRef, children, onDismiss }: SheetModalProps) {
  const insets = useSafeAreaInsets();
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
      onDismiss={onDismiss}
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
