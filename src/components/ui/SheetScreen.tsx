import { createContext, FC, ReactNode, Ref, useCallback, useContext, useEffect, useImperativeHandle, useRef } from 'react';
import { Platform, StyleSheet } from 'react-native';
import BottomSheet, {
  BottomSheetBackdrop,
  BottomSheetBackdropProps,
  BottomSheetBackgroundProps,
  BottomSheetFooter,
  BottomSheetFooterProps,
} from '@gorhom/bottom-sheet';
import { NavigationAction, useNavigation } from '@react-navigation/native';
import Animated, { SharedValue, useAnimatedKeyboard, useAnimatedStyle } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, radii } from '../../theme';
import { sheetStyles } from './SheetModal';

// The keyboard's height, read once by the sheet for its footer. gorhom remounts the footer each
// time footerComponent changes (the Journal's, on every keystroke), and a footer's own
// useAnimatedKeyboard starts at 0 until the keyboard moves again, so it sank under the keyboard.
const SheetKeyboardHeight = createContext<SharedValue<number> | null>(null);

export interface SheetHandle {
  close: () => void; // animates down; still asks first if the sheet can't close
  forceClose: () => void; // animates down and leaves, e.g. after "Close without saving?"
}

interface SheetScreenProps {
  snapPoints?: string[]; // none: the sheet fits its content
  children: ReactNode;
  backgroundColor?: string;
  // Draws the whole sheet surface instead (e.g. the Journal's scalloped paper); backgroundColor is ignored.
  backgroundComponent?: FC<BottomSheetBackgroundProps>;
  handleTopInset?: number; // extra room above the grabber, e.g. below a cut top edge
  // Pinned to the bottom of the sheet, above the nav bar and the keyboard (render a SheetFooter).
  footerComponent?: FC<BottomSheetFooterProps>;
  // While false, closing (drag, backdrop, back button, close()) calls onBlockedClose instead: the
  // sheet stays put (a drag down springs back up).
  canClose?: boolean;
  onBlockedClose?: () => void;
  // False: only the handle drags the sheet, so a swipe down on the content stays the content's
  // (the Journal's note box scrolls its own text).
  contentDrags?: boolean;
  ref?: Ref<SheetHandle>;
}

// A navigation route drawn as a bottom sheet over the previous screen. The route is a transparent
// modal; the sheet slides up on mount, and the route is popped once the sheet has slid away.
// (The native formSheet renders full screen on Android, so the sheet is drawn in JS instead.)
export default function SheetScreen({
  snapPoints,
  children,
  backgroundColor = colors.sheetTint,
  backgroundComponent,
  handleTopInset = 0,
  footerComponent,
  canClose = true,
  onBlockedClose,
  contentDrags = true,
  ref,
}: SheetScreenProps) {
  const navigation = useNavigation();
  const sheetRef = useRef<BottomSheet>(null);
  const keyboard = useAnimatedKeyboard();
  const leaving = useRef(false);
  const bypass = useRef(false);
  const pendingAction = useRef<NavigationAction | null>(null);
  // What the last blocked close was asked by: a navigation (a reminder tapped over a draft), or
  // nothing (drag, backdrop, back, close()). Close on the "Close without saving?" card carries it
  // out; dropping it ended every such close on a plain goBack (TEST_FINDINGS E17).
  const blockedAction = useRef<NavigationAction | null>(null);
  // Latest props for the callbacks below, which gorhom and the navigator hold on to.
  const guard = useRef({ canClose, onBlockedClose });
  guard.current = { canClose, onBlockedClose };
  const isBlocked = () => !bypass.current && !guard.current.canClose;
  const askFirst = (action: NavigationAction | null) => {
    blockedAction.current = action;
    guard.current.onBlockedClose?.();
  };

  useImperativeHandle(ref, () => ({
    close: () => {
      if (isBlocked()) askFirst(null);
      else sheetRef.current?.close();
    },
    forceClose: () => {
      bypass.current = true;
      pendingAction.current = blockedAction.current;
      sheetRef.current?.close();
    },
  }));

  // Switching between snap points and fitting the content (e.g. Your cycles' list, pulled up to
  // 94%, then a storm's calendar): settle on the first position, or the sheet keeps the old
  // height's place and floats above the bottom of the screen.
  const fitsContent = !snapPoints;
  const firstLayout = useRef(true);
  useEffect(() => {
    if (firstLayout.current) {
      firstLayout.current = false;
      return;
    }
    sheetRef.current?.snapToIndex(0);
  }, [fitsContent]);

  // Back button / gestures pop the route: slide the sheet down first, then leave.
  useEffect(
    () =>
      navigation.addListener('beforeRemove', (e) => {
        if (leaving.current) return;
        e.preventDefault();
        if (isBlocked()) {
          askFirst(e.data.action);
          return;
        }
        pendingAction.current = e.data.action;
        sheetRef.current?.close();
      }),
    [navigation]
  );

  // A drag down that would close the sheet: send it back up before it's gone, and ask.
  const onAnimate = useCallback((_from: number, to: number) => {
    if (to !== -1 || !isBlocked()) return;
    sheetRef.current?.snapToIndex(0);
    askFirst(null);
  }, []);

  const onChange = useCallback(
    (index: number) => {
      if (index !== -1) return;
      if (isBlocked()) {
        sheetRef.current?.snapToIndex(0);
        askFirst(null);
        return;
      }
      leaving.current = true;
      if (pendingAction.current) navigation.dispatch(pendingAction.current);
      else navigation.goBack();
    },
    [navigation]
  );

  // A tap outside closes, or (while blocked) asks and leaves the sheet where it is.
  const renderBackdrop = useCallback(
    (props: BottomSheetBackdropProps) => (
      <BottomSheetBackdrop
        {...props}
        appearsOnIndex={0}
        disappearsOnIndex={-1}
        opacity={1}
        pressBehavior={canClose ? 'close' : 0}
        onPress={canClose ? undefined : () => askFirst(null)}
        style={[props.style, styles.scrim]}
      />
    ),
    [canClose]
  );

  return (
    <SheetKeyboardHeight.Provider value={keyboard.height}>
      <BottomSheet
        ref={sheetRef}
        index={0}
        snapPoints={snapPoints}
        enableDynamicSizing={!snapPoints}
        enablePanDownToClose
        enableContentPanningGesture={contentDrags}
        onAnimate={onAnimate}
        onChange={onChange}
        backdropComponent={renderBackdrop}
        backgroundComponent={backgroundComponent}
        footerComponent={footerComponent}
        backgroundStyle={[styles.background, { backgroundColor }]}
        handleStyle={handleTopInset ? { paddingTop: handleTopInset } : undefined}
        handleIndicatorStyle={sheetStyles.grabber}
        keyboardBehavior="interactive"
        keyboardBlurBehavior="restore"
        android_keyboardInputMode="adjustResize"
      >
        {children}
      </BottomSheet>
    </SheetKeyboardHeight.Provider>
  );
}

// A sheet's footer: above the nav bar, and above the keyboard while it's open, following it as it
// slides. gorhom lifts it on iOS only: with adjustResize it leaves the keyboard to Android, which
// draws edge to edge and no longer shrinks the window, so the keyboard covered the footer. Only
// inside a SheetScreen, which reads the keyboard for it.
// Room at the bottom of a sheet's page for its footer (footerHeight) and whatever sits under it:
// the nav bar, or the keyboard while it's open (Android draws edge to edge, so the keyboard covers
// the sheet instead of shrinking it). Placed after a scrolling page, it ends the page above them,
// so the page can keep a cursor in view. Only inside a SheetScreen, which reads the keyboard.
// The keyboard's height as it slides, frame by frame (null outside a SheetScreen): what sizes the
// page's end and footer, for a block that must shrink and grow with them, in step (the journal note).
export const useSheetKeyboardHeight = () => useContext(SheetKeyboardHeight);

export function SheetPageEnd({ footerHeight }: { footerHeight: number }) {
  const insets = useSafeAreaInsets();
  const keyboardHeight = useContext(SheetKeyboardHeight);
  const android = Platform.OS === 'android';
  const room = useAnimatedStyle(() => ({
    height: footerHeight + (android ? Math.max(insets.bottom, keyboardHeight?.value ?? 0) : insets.bottom),
  }));
  return <Animated.View style={room} />;
}

export function SheetFooter({ children, ...props }: BottomSheetFooterProps & { children: ReactNode }) {
  const insets = useSafeAreaInsets();
  const keyboardHeight = useContext(SheetKeyboardHeight);
  const android = Platform.OS === 'android';
  const lift = useAnimatedStyle(() => ({
    transform: [{ translateY: android ? -Math.max(insets.bottom, keyboardHeight?.value ?? 0) : 0 }],
  }));
  return (
    <BottomSheetFooter {...props} bottomInset={android ? 0 : insets.bottom}>
      <Animated.View style={lift}>{children}</Animated.View>
    </BottomSheetFooter>
  );
}

const styles = StyleSheet.create({
  scrim: { backgroundColor: colors.scrim },
  background: { borderTopLeftRadius: radii.sheet, borderTopRightRadius: radii.sheet },
});
