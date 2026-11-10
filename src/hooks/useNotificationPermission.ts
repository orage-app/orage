import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';
import {
  getNotificationPermission,
  NotificationPermission,
  openNotificationSettings,
  requestNotificationPermission,
} from '../store/notifications';

export interface NotificationPermissionFlow {
  permission: NotificationPermission | null; // null until first checked
  refused: boolean; // the phone said no: only its settings can allow it again
  ask: () => Promise<NotificationPermission>; // the phone's prompt, while it still allows it
  markRefused: () => void; // counts as refused without asking (Orage is already blocked)
  openSettings: () => void;
}

// The phone's notification permission and the ask → refused → settings flow around it, shared by
// the reminder offers and Settings' switches: two copies of this flow had drifted apart, and pain
// test MAJ-1 grew out of that. onGranted runs whenever the app comes back to the front with the
// notifications allowed (she allowed them in the phone's settings); whether that still means
// anything is the caller's call (the offer checks it is still pending; the switches check one of
// them is waiting).
export function useNotificationPermission(onGranted: () => void): NotificationPermissionFlow {
  const [permission, setPermission] = useState<NotificationPermission | null>(null);
  const [refused, setRefused] = useState(false);
  const granted = useRef(onGranted);
  granted.current = onGranted;

  // Checked again on coming back to the app: she may have allowed them in the phone's settings.
  useEffect(() => {
    const check = async (state?: string) => {
      if (state !== undefined && state !== 'active') return;
      const result = await getNotificationPermission();
      setPermission(result);
      if (result === 'granted') {
        setRefused(false);
        granted.current();
      }
    };
    check();
    const subscription = AppState.addEventListener('change', check);
    return () => subscription.remove();
  }, []);

  const ask = useCallback(async () => {
    const result = await requestNotificationPermission();
    setPermission(result);
    setRefused(result !== 'granted');
    return result;
  }, []);

  return { permission, refused, ask, markRefused: () => setRefused(true), openSettings: openNotificationSettings };
}
