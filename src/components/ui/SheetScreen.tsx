import { ReactNode, Ref, useCallback, useEffect, useImperativeHandle, useRef } from 'react';
import { StyleSheet } from 'react-native';
import BottomSheet, { BottomSheetBackdrop, BottomSheetBackdropProps } from '@gorhom/bottom-sheet';
import { NavigationAction, useNavigation } from '@react-navigation/native';
import { colors, radii } from '../../theme';
import { sheetStyles } from './SheetModal';

export interface SheetHandle {
  close: () => void; // animates down; still asks first if the sheet can't close
  forceClose: () => void; // animates down and leaves, e.g. after "Close without saving?"
}

interface SheetScreenProps {
  snapPoints: string[];
  children: ReactNode;
  backgroundColor?: string;
  // While false, closing (drag, backdrop, back button, close()) snaps back and calls onBlockedClose.
  canClose?: boolean;
  onBlockedClose?: () => void;
  ref?: Ref<SheetHandle>;
}

// A navigation route drawn as a bottom sheet over the previous screen. The route is a transparent
// modal; the sheet slides up on mount, and the route is popped once the sheet has slid away.
// (The native formSheet renders full screen on Android, so the sheet is drawn in JS instead.)
export default function SheetScreen({
  snapPoints,
  children,
  backgroundColor = colors.sheetTint,
  canClose = true,
  onBlockedClose,
  ref,
}: SheetScreenProps) {
  const navigation = useNavigation();
  const sheetRef = useRef<BottomSheet>(null);
  const leaving = useRef(false);
  const bypass = useRef(false);
  const pendingAction = useRef<NavigationAction | null>(null);
  // Latest props for the callbacks below, which gorhom and the navigator hold on to.
  const guard = useRef({ canClose, onBlockedClose });
  guard.current = { canClose, onBlockedClose };

  useImperativeHandle(ref, () => ({
    close: () => sheetRef.current?.close(),
    forceClose: () => {
      bypass.current = true;
      sheetRef.current?.close();
    },
  }));

  // Back button / gestures pop the route: slide the sheet down first, then leave.
  useEffect(
    () =>
      navigation.addListener('beforeRemove', (e) => {
        if (leaving.current) return;
        e.preventDefault();
        pendingAction.current = e.data.action;
        sheetRef.current?.close();
      }),
    [navigation]
  );

  const onChange = useCallback(
    (index: number) => {
      if (index !== -1) return;
      if (!bypass.current && !guard.current.canClose) {
        sheetRef.current?.snapToIndex(0);
        guard.current.onBlockedClose?.();
        return;
      }
      leaving.current = true;
      if (pendingAction.current) navigation.dispatch(pendingAction.current);
      else navigation.goBack();
    },
    [navigation]
  );

  const renderBackdrop = useCallback(
    (props: BottomSheetBackdropProps) => (
      <BottomSheetBackdrop
        {...props}
        appearsOnIndex={0}
        disappearsOnIndex={-1}
        opacity={1}
        pressBehavior="close"
        style={[props.style, styles.scrim]}
      />
    ),
    []
  );

  return (
    <BottomSheet
      ref={sheetRef}
      index={0}
      snapPoints={snapPoints}
      enableDynamicSizing={false}
      enablePanDownToClose
      onChange={onChange}
      backdropComponent={renderBackdrop}
      backgroundStyle={[styles.background, { backgroundColor }]}
      handleIndicatorStyle={sheetStyles.grabber}
      keyboardBehavior="interactive"
      keyboardBlurBehavior="restore"
      android_keyboardInputMode="adjustResize"
    >
      {children}
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  scrim: { backgroundColor: colors.scrim },
  background: { borderTopLeftRadius: radii.sheet, borderTopRightRadius: radii.sheet },
});
