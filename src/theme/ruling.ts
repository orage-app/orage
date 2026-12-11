import { Platform } from 'react-native';
import { fontFamilies } from './typography';

// The journal note's text on the paper's rules (v1.0.0 A1).
//
// Each font's vertical metrics (hhea ascender, descender, line gap, in font units), read from the
// bundled files (ruling.test.ts reads them again, so the table can't drift from the fonts).
export const FONT_METRICS: Record<string, { unitsPerEm: number; ascender: number; descender: number; lineGap: number }> = {
  [fontFamilies.serif]: { unitsPerEm: 2000, ascender: 1956, descender: 510, lineGap: 0 },
  [fontFamilies.sans]: { unitsPerEm: 2048, ascender: 1984, descender: 494, lineGap: 0 },
  [fontFamilies.sansMedium]: { unitsPerEm: 2048, ascender: 1984, descender: 494, lineGap: 0 },
  [fontFamilies.hand]: { unitsPerEm: 1000, ascender: 660, descender: 340, lineGap: 90 },
};

// How far a line of text must move down so its baseline lands on the rule at the bottom of its
// line box. React Native centres the font in the line box on both platforms: Android splits the
// leading in half around ascent + descent (CustomLineHeightSpan); iOS lays the line at the bottom
// and raises it by half of (line height - font line height), the font's line gap included
// (RCTApplyBaselineOffset). Both in the same units as `fontSize` and `lineHeight`.
export function getBaselineNudge(
  fontFamily: string,
  fontSize: number,
  lineHeight: number,
  os: string = Platform.OS
): number {
  const font = FONT_METRICS[fontFamily];
  if (!font) throw new Error(`No metrics for ${fontFamily}`);
  const scale = fontSize / font.unitsPerEm;
  const ascent = font.ascender * scale;
  const descent = font.descender * scale;
  const gap = os === 'ios' ? font.lineGap * scale : 0;
  const baseline = (lineHeight + ascent - descent + gap) / 2;
  return lineHeight - baseline;
}

// The room to leave above a block so its top lands on the next rule of a page ruled every `gap`
// from `pageTop` (both tops on screen): 0 when it's already on one.
export function getSpaceToRule(blockTop: number, pageTop: number, gap: number): number {
  const into = (((blockTop - pageTop) % gap) + gap) % gap;
  return into < 0.5 || gap - into < 0.5 ? 0 : gap - into;
}

// What a size given to React Native (font size or line height, in sp) measures on screen (dp) at
// the phone's font size, and back. Linear (sp × scale) except on Android 14+ (API 34) from 104 %,
// where Android grows big sizes less than small ones (non-linear font scaling): a line height of
// 30.8 at 130 % came out 30.8, not 40, on the emulator (2026-12-11). The tables are Android's own
// (FontScaleConverterFactory, AOSP): screen sizes for these sp sizes, per font scale; between two
// scales Android blends the tables, past the last size it scales 1:1, above 2.0 it is linear.
const CURVE_SP = [8, 10, 12, 14, 18, 20, 24, 30, 100];
const ANDROID_CURVES: [number, number[]][] = [
  [1.05, [8.4, 10.5, 12.6, 14.8, 18.6, 20.6, 24.4, 30, 100]],
  [1.1, [8.8, 11, 13.2, 15.6, 19.2, 21.2, 24.8, 30, 100]],
  [1.15, [9.2, 11.5, 13.8, 16.4, 19.8, 21.8, 25.2, 30, 100]],
  [1.2, [9.6, 12, 14.4, 17.2, 20.4, 22.4, 25.6, 30, 100]],
  [1.3, [10.4, 13, 15.6, 18.8, 21.6, 23.6, 26.4, 30, 100]],
  [1.5, [12, 15, 18, 22, 24, 26, 28, 30, 100]],
  [1.8, [14.4, 18, 21.6, 24.4, 27.6, 30.8, 32.8, 34.8, 100]],
  [2, [16, 20, 24, 26, 30, 34, 36, 38, 100]],
];
const NON_LINEAR_FROM = 1.04;
const NON_LINEAR_API = 34;

function lookup(value: number, from: number[], to: number[]): number {
  const last = from.length - 1;
  if (value >= from[last]) return value * (to[last] / from[last]);
  let lower = -1;
  while (lower + 1 <= last && from[lower + 1] <= value) lower++;
  const [x0, y0] = lower === -1 ? [0, 0] : [from[lower], to[lower]];
  const [x1, y1] = [from[lower + 1], to[lower + 1]];
  return y0 + ((value - x0) / (x1 - x0)) * (y1 - y0);
}

// The phone's table at this scale (blended between Android's two nearest), or null when linear.
function androidCurve(fontScale: number, os: string, apiLevel: number): number[] | null {
  if (os !== 'android' || !(apiLevel >= NON_LINEAR_API) || fontScale < NON_LINEAR_FROM) return null;
  const upper = ANDROID_CURVES.findIndex(([scale]) => scale >= fontScale);
  if (upper === -1) return null;
  if (upper === 0 || ANDROID_CURVES[upper][0] === fontScale) return ANDROID_CURVES[upper][1];
  const [s0, dp0] = ANDROID_CURVES[upper - 1];
  const [s1, dp1] = ANDROID_CURVES[upper];
  const t = (fontScale - s0) / (s1 - s0);
  return CURVE_SP.map((_sp, i) => dp0[i] + t * (dp1[i] - dp0[i]));
}

const apiLevelNow = () => (Platform.OS === 'android' ? Number(Platform.Version) : 0);

export function toScreenSize(sp: number, fontScale: number, os: string = Platform.OS, apiLevel = apiLevelNow()): number {
  const curve = androidCurve(fontScale, os, apiLevel);
  return curve ? lookup(sp, CURVE_SP, curve) : sp * fontScale;
}

export function fromScreenSize(dp: number, fontScale: number, os: string = Platform.OS, apiLevel = apiLevelNow()): number {
  const curve = androidCurve(fontScale, os, apiLevel);
  return curve ? lookup(dp, curve, CURVE_SP) : dp / fontScale;
}

// A line of text set on the page's still rules (the journal's top bar, step titles, the note): its
// line box spans whole rules (two when the phone's font size makes the text too tall for one;
// Fraunces needs ~1.25× its size) and `top` moves its baseline onto the rule at the box's bottom.
// `lineHeight` is what to give React Native, which its font scaling brings back to `line` on screen.
export function getRuleLine(
  fontFamily: string,
  fontSize: number,
  fontScale: number,
  gap: number,
  os: string = Platform.OS,
  apiLevel = apiLevelNow()
): { line: number; lineHeight: number; top: number } {
  const size = toScreenSize(fontSize, fontScale, os, apiLevel);
  const line = gap * Math.max(1, Math.ceil((size * 1.25) / gap));
  return {
    line,
    lineHeight: fromScreenSize(line, fontScale, os, apiLevel),
    top: getBaselineNudge(fontFamily, size, line, os),
  };
}

// How far to move something whose line should end at `bottom` (on the page, from its top) so it
// ends on the nearest rule instead, up (negative) or down: never more than half a rule.
export function getOffsetToNearestRule(bottom: number, gap: number): number {
  const into = ((bottom % gap) + gap) % gap;
  if (into === 0) return 0;
  return into < gap / 2 ? -into : gap - into;
}
