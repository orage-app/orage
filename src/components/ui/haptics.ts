import * as Haptics from 'expo-haptics';
import { Platform } from 'react-native';

// Haptics are a small reward on a few moments only: the tab bar, confirming a storm change or
// onboarding, a mood dropped in its slot, and saving a journal page. Nothing else buzzes.
function run(effect: () => Promise<void>) {
  if (Platform.OS === 'web') return;
  effect().catch(() => {});
}

export const haptics = {
  select: () => run(() => Haptics.selectionAsync()),
  light: () => run(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light)),
  success: () => run(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)),
};
