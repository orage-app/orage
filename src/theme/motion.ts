import { Easing } from 'react-native-reanimated';

// Durations in ms. Motion stays soft and slow, like weather.
export const durations = {
  fast: 150,
  base: 250,
  slow: 600,
  skyCrossfade: 800,
  skyDrift: 20000,
  stagger: 60, // between blocks of a screen fading in
} as const;

export const easings = {
  standard: Easing.bezier(0.25, 0.1, 0.25, 1),
  gentle: Easing.inOut(Easing.sin),
} as const;

export const springs = {
  snappy: { damping: 18, stiffness: 220, mass: 0.8 },
  soft: { damping: 16, stiffness: 120 },
} as const;

export const pressedScale = 0.97;

// How far a block rises while it fades in, in pt.
export const revealOffset = 12;
// Blocks after this one fade in together, so long screens don't wait.
export const revealMaxIndex = 6;
