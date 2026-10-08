import { TextStyle } from 'react-native';
// Per-weight imports: the package root would bundle every weight (~3 MB).
import { Fraunces_400Regular } from '@expo-google-fonts/fraunces/400Regular';
import { Fraunces_400Regular_Italic } from '@expo-google-fonts/fraunces/400Regular_Italic';
import { Inter_400Regular } from '@expo-google-fonts/inter/400Regular';
import { Inter_500Medium } from '@expo-google-fonts/inter/500Medium';
import { Inter_600SemiBold } from '@expo-google-fonts/inter/600SemiBold';
import { colors } from './colors';

// Pecita (SIL OFL, pecita.eu): connected handwriting, bundled in assets/fonts.
// TrueType conversion of the original .otf: Android (seen on HyperOS) drew the CFF version in the system font.
const Pecita = require('../../assets/fonts/Pecita.ttf');

// Each weight is its own family with custom fonts: pick the family, never set fontWeight
// (on Android, fontWeight on a custom family silently falls back to the system font).
export const fontFamilies = {
  serif: 'Fraunces_400Regular',
  serifItalic: 'Fraunces_400Regular_Italic',
  sans: 'Inter_400Regular',
  sansMedium: 'Inter_500Medium',
  sansSemiBold: 'Inter_600SemiBold',
  hand: 'Pecita',
} as const;

// Passed to useFonts() in App.tsx; keys must match fontFamilies values.
export const fontAssets = {
  Fraunces_400Regular,
  Fraunces_400Regular_Italic,
  Inter_400Regular,
  Inter_500Medium,
  Inter_600SemiBold,
  Pecita,
};

type Role =
  | 'display'
  | 'title'
  | 'cardTitle'
  | 'section'
  | 'body'
  | 'bodyStrong'
  | 'label'
  | 'caption'
  | 'prompt'
  | 'hand'
  | 'handButton';

export const typography: Record<Role, TextStyle> = {
  // Fraunces needs ~1.23× its size (descent ~0.3×): a tighter line crops "p" and "g" on Android.
  display: { fontFamily: fontFamilies.serif, fontSize: 40, lineHeight: 50, color: colors.textPrimary },
  title: { fontFamily: fontFamilies.serif, fontSize: 32, lineHeight: 40, color: colors.textPrimary },
  cardTitle: { fontFamily: fontFamilies.serif, fontSize: 20, lineHeight: 26, color: colors.textPrimary },
  section: { fontFamily: fontFamilies.sansSemiBold, fontSize: 16, lineHeight: 22, color: colors.textPrimary },
  body: { fontFamily: fontFamilies.sans, fontSize: 15, lineHeight: 20, color: colors.textPrimary },
  bodyStrong: { fontFamily: fontFamilies.sansSemiBold, fontSize: 14, lineHeight: 20, color: colors.textPrimary },
  label: { fontFamily: fontFamilies.sansMedium, fontSize: 13, lineHeight: 18, color: colors.textTertiary },
  caption: { fontFamily: fontFamilies.sans, fontSize: 11, lineHeight: 14, color: colors.iconMuted },
  // Journal
  prompt: { fontFamily: fontFamilies.serif, fontSize: 17, lineHeight: 24, color: colors.textPrimary },
  hand: { fontFamily: fontFamilies.hand, fontSize: 22, lineHeight: 34, color: colors.handInk },
  handButton: { fontFamily: fontFamilies.hand, fontSize: 19, lineHeight: 26, color: colors.handInk },
};

// Largest system font scale for text in fixed-size pills (chips, badges, tabs, switchers),
// so big accessibility fonts grow them without breaking their shape.
export const maxFontScale = {
  pill: 1.3,
  tabBar: 1.2,
} as const;
