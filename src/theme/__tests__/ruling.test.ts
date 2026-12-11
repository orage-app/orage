import { readFileSync } from 'fs';
import { join } from 'path';
import { FONT_METRICS, fromScreenSize, getBaselineNudge, getOffsetToNearestRule, getRuleLine, getSpaceToRule, toScreenSize } from '../ruling';
import { fontFamilies, typography } from '../typography';

const ROOT = join(__dirname, '../../..');
const FILES: Record<string, string> = {
  [fontFamilies.serif]: 'node_modules/@expo-google-fonts/fraunces/400Regular/Fraunces_400Regular.ttf',
  [fontFamilies.sans]: 'node_modules/@expo-google-fonts/inter/400Regular/Inter_400Regular.ttf',
  [fontFamilies.sansMedium]: 'node_modules/@expo-google-fonts/inter/500Medium/Inter_500Medium.ttf',
  [fontFamilies.hand]: 'assets/fonts/Pecita.ttf',
};

// The hhea table's ascender, descender and line gap, and head's units per em.
function readMetrics(path: string) {
  const data = readFileSync(join(ROOT, path));
  const tables: Record<string, number> = {};
  for (let i = 0; i < data.readUInt16BE(4); i++) {
    const at = 12 + 16 * i;
    tables[data.toString('latin1', at, at + 4)] = data.readUInt32BE(at + 8);
  }
  return {
    unitsPerEm: data.readUInt16BE(tables.head + 18),
    ascender: data.readInt16BE(tables.hhea + 4),
    descender: -data.readInt16BE(tables.hhea + 6),
    lineGap: data.readInt16BE(tables.hhea + 8),
  };
}

describe('FONT_METRICS', () => {
  it.each(Object.keys(FILES))('matches the bundled font file (%s)', (family) => {
    expect(FONT_METRICS[family]).toEqual(readMetrics(FILES[family]));
  });
});

// Where React Native puts the baseline in a line box, from its own code: Android adds half the
// leading above the ascent (rounded up, in whole pixels).
const androidBaseline = (family: string, size: number, lineHeight: number) => {
  const font = FONT_METRICS[family];
  const ascent = Math.ceil((font.ascender * size) / font.unitsPerEm);
  const descent = Math.ceil((font.descender * size) / font.unitsPerEm);
  return ascent + Math.ceil((lineHeight - ascent - descent) / 2);
};

describe('getBaselineNudge', () => {
  it.each([1, 1.3, 2])('puts the note’s baseline on the rule under its line on Android, within a pixel (font size ×%s)', (scale) => {
    const { fontFamily, fontSize } = typography.hand;
    const size = fontSize! * scale;
    const nudge = getBaselineNudge(fontFamily!, size, 40 * scale, 'android');
    expect(nudge).toBeGreaterThan(0);
    expect(Math.abs(androidBaseline(fontFamily!, size, 40 * scale) + nudge - 40 * scale)).toBeLessThanOrEqual(1);
  });

  it('counts the handwriting’s line gap on iOS only', () => {
    const android = getBaselineNudge(fontFamilies.hand, 22, 40, 'android');
    const ios = getBaselineNudge(fontFamilies.hand, 22, 40, 'ios');
    expect(android - ios).toBeCloseTo((90 * 22) / 1000 / 2);
    expect(getBaselineNudge(fontFamilies.serif, 17, 40, 'ios')).toBe(getBaselineNudge(fontFamilies.serif, 17, 40, 'android'));
  });
});

describe('getSpaceToRule', () => {
  it('moves a block down to the next rule of the page', () => {
    expect(getSpaceToRule(100 + 250, 100, 40)).toBe(30); // 250 into the page: the rule at 280
    expect(getSpaceToRule(100 + 239, 100, 40)).toBe(1);
  });
  it('leaves a block already on a rule where it is (a rounding pixel aside)', () => {
    expect(getSpaceToRule(100 + 280, 100, 40)).toBe(0);
    expect(getSpaceToRule(100 + 280.3, 100, 40)).toBe(0);
    expect(getSpaceToRule(100 + 279.7, 100, 40)).toBe(0);
  });
  it('works for a page that starts below the block’s measure (scrolled, or measured early)', () => {
    expect(getSpaceToRule(90, 100, 40)).toBe(10);
  });
});

describe('getRuleLine', () => {
  it('sets a top bar text on one rule, its baseline on the rule under it', () => {
    const date = getRuleLine(fontFamilies.serif, 20, 1, 40, 'android');
    expect(date).toEqual({ line: 40, lineHeight: 40, top: getBaselineNudge(fontFamilies.serif, 20, 40, 'android') });
    expect(Math.abs(androidBaseline(fontFamilies.serif, 20, 40) + date.top - 40)).toBeLessThanOrEqual(1);
  });

  it('gives React Native a line height that its font scaling brings back to whole rules', () => {
    const big = getRuleLine(fontFamilies.serif, 20, 1.3, 40, 'android');
    expect(big.line).toBe(40);
    expect(big.lineHeight * 1.3).toBeCloseTo(40);
    expect(big.top).toBeCloseTo(getBaselineNudge(fontFamilies.serif, 26, 40, 'android'));
  });

  it('takes two rules when the text grows too tall for one, so Fraunces keeps its descenders', () => {
    const huge = getRuleLine(fontFamilies.serif, 20, 2, 40, 'android');
    expect(huge.line).toBe(80);
    expect(huge.lineHeight * 2).toBeCloseTo(80);
  });
});

// Android 14+ scales big sizes less than small ones from 104 % (its FontScaleConverterFactory).
describe('toScreenSize / fromScreenSize', () => {
  it('is linear on iOS, before Android 14 and at or under 100 % (the user’s phone is at 90 %)', () => {
    expect(toScreenSize(40, 1.3, 'ios', 0)).toBeCloseTo(52);
    expect(toScreenSize(40, 1.3, 'android', 33)).toBeCloseTo(52);
    expect(toScreenSize(40, 0.9, 'android', 36)).toBeCloseTo(36);
    expect(fromScreenSize(40, 0.9, 'android', 36)).toBeCloseTo(44.44);
  });

  it('follows Android’s own table from 104 % on Android 14+', () => {
    expect(toScreenSize(22, 1.3, 'android', 36)).toBeCloseTo(25); // between 20 → 23.6 and 24 → 26.4
    expect(toScreenSize(30.77, 1.3, 'android', 36)).toBeCloseTo(30.77); // measured on the emulator, 2026-12-11
    expect(toScreenSize(40, 1.5, 'android', 34)).toBeCloseTo(40); // past 30, back to 1:1
    expect(toScreenSize(10, 1.4, 'android', 36)).toBeCloseTo(14); // halfway between the 1.3 (13) and 1.5 (15) tables
    expect(toScreenSize(10, 2.5, 'android', 36)).toBeCloseTo(25); // above 2.0, linear again
    expect(toScreenSize(10, 1.03, 'android', 36)).toBeCloseTo(10.3); // under 104 %, linear
  });

  it('turns a screen size back into what to give React Native', () => {
    for (const scale of [0.85, 1, 1.05, 1.15, 1.3, 1.4, 1.5, 1.8, 2, 2.4]) {
      for (const dp of [13, 20, 26, 40, 80]) {
        expect(toScreenSize(fromScreenSize(dp, scale, 'android', 36), scale, 'android', 36)).toBeCloseTo(dp);
      }
    }
  });

  it('puts every journal rule line at whole rules on screen at any font scale', () => {
    for (const scale of [0.85, 0.9, 1, 1.1, 1.15, 1.3, 1.5, 1.8, 2]) {
      const line = getRuleLine(fontFamilies.hand, 22, scale, 40, 'android', 36);
      expect(toScreenSize(line.lineHeight, scale, 'android', 36)).toBeCloseTo(line.line);
      expect(line.line % 40).toBe(0);
    }
  });
});

describe('getOffsetToNearestRule', () => {
  it('moves a line to the nearest rule, up or down, never more than half a rule', () => {
    expect(getOffsetToNearestRule(321, 40)).toBe(-1); // the sky step's hint today
    expect(getOffsetToNearestRule(359, 40)).toBe(1);
    expect(getOffsetToNearestRule(339, 40)).toBe(-19);
    expect(getOffsetToNearestRule(320, 40)).toBe(0);
    expect(getOffsetToNearestRule(340, 40)).toBe(20);
    for (let bottom = 0; bottom < 200; bottom += 3.7) {
      const offset = getOffsetToNearestRule(bottom, 40);
      expect(Math.abs(offset)).toBeLessThanOrEqual(20);
      expect(((bottom + offset) % 40 + 40) % 40).toBeCloseTo(0);
    }
  });
});
