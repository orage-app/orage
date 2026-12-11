import { colors, gradients, opacities, palette, skyVeil, skyWash } from './colors';
import { fontAssets, fontFamilies, maxFontScale, typography } from './typography';
import { radii, shadows, sizes, spacing } from './spacing';
import { durations, easings, pressedScale, revealMaxIndex, revealOffset, springs } from './motion';

export const theme = { colors, gradients, opacities, palette, skyVeil, skyWash, fontFamilies, typography, spacing, radii, sizes, shadows };

export { colors, gradients, opacities, palette, skyVeil, skyWash, fontAssets, fontFamilies, maxFontScale, typography, spacing, radii, sizes, shadows };
export { durations, easings, pressedScale, revealMaxIndex, revealOffset, springs };
export type { Season } from './colors';
export type { Gradient } from './gradient';
export {
  FONT_METRICS,
  fromScreenSize,
  getBaselineNudge,
  getOffsetToNearestRule,
  getRuleLine,
  getSpaceToRule,
  toScreenSize,
} from './ruling';
