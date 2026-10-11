import { AccessibilityActionEvent, AccessibilityActionInfo } from 'react-native';

const ACTIVATE: AccessibilityActionInfo[] = [{ name: 'activate' }];

// For a view whose tap comes from a gesture handler: a screen reader's double tap sends the
// "activate" action, which the gesture never sees, so the view handles it itself.
export function activateProps(onActivate: () => void) {
  return {
    accessibilityActions: ACTIVATE,
    onAccessibilityAction: (event: AccessibilityActionEvent) => {
      if (event.nativeEvent.actionName === 'activate') onActivate();
    },
  };
}
