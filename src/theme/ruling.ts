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

// A line of text set on the page's still rules (the journal's top bar): its line box spans whole
// rules (two when the phone's font size makes the text too tall for one; Fraunces needs ~1.25×
// its size) and `top` moves its baseline onto the rule at the box's bottom. `lineHeight` is what
// to give React Native, which grows it with the font size back to `line` on screen.
export function getRuleLine(
  fontFamily: string,
  fontSize: number,
  fontScale: number,
  gap: number,
  os: string = Platform.OS
): { line: number; lineHeight: number; top: number } {
  const size = fontSize * fontScale;
  const line = gap * Math.max(1, Math.ceil((size * 1.25) / gap));
  return { line, lineHeight: line / fontScale, top: getBaselineNudge(fontFamily, size, line, os) };
}

// How far to move something whose line should end at `bottom` (on the page, from its top) so it
// ends on the nearest rule instead, up (negative) or down: never more than half a rule.
export function getOffsetToNearestRule(bottom: number, gap: number): number {
  const into = ((bottom % gap) + gap) % gap;
  if (into === 0) return 0;
  return into < gap / 2 ? -into : gap - into;
}
