import { useEffect, useRef } from 'react';
import { BackHandler } from 'react-native';

// While `enabled`, Android's back button runs `onBack` instead of the default (leaving the screen
// or the app). Added last, so it runs before React Navigation's own handler.
export function useHardwareBack(enabled: boolean, onBack: () => void): void {
  const latest = useRef(onBack);
  latest.current = onBack;
  useEffect(() => {
    if (!enabled) return;
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      latest.current();
      return true;
    });
    return () => subscription.remove();
  }, [enabled]);
}
