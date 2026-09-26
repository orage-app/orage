import { colors, gradients, palette, skyVeil } from './colors';
import { fontAssets, fontFamilies, typography } from './typography';
import { radii, shadows, sizes, spacing } from './spacing';
import { durations, easings, pressedScale, springs } from './motion';

export const theme = { colors, gradients, palette, skyVeil, fontFamilies, typography, spacing, radii, sizes, shadows };

export { colors, gradients, palette, skyVeil, fontAssets, fontFamilies, typography, spacing, radii, sizes, shadows };
export { durations, easings, pressedScale, springs };
export type { Season } from './colors';
export { gradientColorAt, withAlpha } from './gradient';
export type { Gradient } from './gradient';
