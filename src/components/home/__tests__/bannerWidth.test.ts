import fs from 'node:fs';
import path from 'node:path';
import { addDays } from '../../../domain/dateMath';
import { getStormBanner, getStormDayBanner } from '../../../domain/stormRange';
import { sizes, spacing, typography } from '../../../theme';

// Every Home banner fits one line on a 360 dp phone, the narrowest common Android width
// (TEST_FINDINGS P4), measured with Inter's own advance widths (no kerning: a little wide, so safe).

const FONTS = path.resolve(__dirname, '../../../../node_modules/@expo-google-fonts/inter');

// Advance width of a text in a TrueType font, from its cmap (format 4) and hmtx tables.
function fontMeasure(file: string): (text: string, size: number) => number {
  const d = fs.readFileSync(file);
  const tables: Record<string, number> = {};
  for (let i = 0; i < d.readUInt16BE(4); i++) tables[d.toString('latin1', 12 + 16 * i, 16 + 16 * i)] = d.readUInt32BE(20 + 16 * i);
  const unitsPerEm = d.readUInt16BE(tables.head + 18);
  const metrics = d.readUInt16BE(tables.hhea + 34);
  const advance = (glyph: number) => d.readUInt16BE(tables.hmtx + 4 * Math.min(glyph, metrics - 1));
  const cmap = tables.cmap;
  let format4 = 0;
  for (let i = 0; i < d.readUInt16BE(cmap + 2) && !format4; i++) {
    const sub = cmap + d.readUInt32BE(cmap + 8 + 8 * i);
    if (d.readUInt16BE(sub) === 4) format4 = sub;
  }
  const segments = d.readUInt16BE(format4 + 6) / 2;
  const ends = format4 + 14;
  const starts = ends + 2 * segments + 2;
  const deltas = starts + 2 * segments;
  const offsets = deltas + 2 * segments;
  const glyphOf = (code: number) => {
    for (let k = 0; k < segments; k++) {
      if (code > d.readUInt16BE(ends + 2 * k)) continue;
      const start = d.readUInt16BE(starts + 2 * k);
      if (code < start) return 0;
      const delta = d.readInt16BE(deltas + 2 * k);
      const offset = d.readUInt16BE(offsets + 2 * k);
      if (offset === 0) return (code + delta) & 0xffff;
      const glyph = d.readUInt16BE(offsets + 2 * k + offset + 2 * (code - start));
      return glyph ? (glyph + delta) & 0xffff : 0;
    }
    return 0;
  };
  return (text, size) => ([...text].reduce((sum, ch) => sum + advance(glyphOf(ch.codePointAt(0)!)), 0) * size) / unitsPerEm;
}

const semiBold = fontMeasure(path.join(FONTS, '600SemiBold/Inter_600SemiBold.ttf'));
const medium = fontMeasure(path.join(FONTS, '500Medium/Inter_500Medium.ttf'));

// The pill (AlertBanner): screen gutters, its padding, the icon, two gaps and "Update".
const PHONE = 360;
const room =
  PHONE -
  2 * sizes.screenGutter -
  2 * spacing.lg -
  sizes.iconMd -
  2 * spacing.md -
  medium('Update', typography.body.fontSize as number);

const today = '2026-03-23';
const banner = (fromISO: string, inDays: number, late = false) => {
  const expected = addDays(fromISO, inDays);
  return getStormBanner({ expected, earliest: expected, latest: expected, late }, fromISO);
};

describe('Home banner width', () => {
  const lines = [
    'How is the weather today?',
    getStormDayBanner(true),
    banner(today, 0),
    banner(today, 1),
    // "Storm around …" on every day of the week.
    ...[0, 1, 2, 3, 4, 5, 6].map((d) => banner(addDays(today, d), 2)),
    banner(today, 1, true),
  ].map((line) => line as string);

  it.each(lines)('“%s” fits one line at 360 dp', (line) => {
    expect(semiBold(line, typography.bodyStrong.fontSize as number)).toBeLessThanOrEqual(room);
  });

  it('measures “Storm around Wednesday.”, the longest day', () => {
    expect(lines).toContain('Storm around Wednesday.');
  });

  // Kept as they are though they take two lines on the narrowest phones (user, 2026-10-19); this also
  // shows the measure catches a line too long.
  it.each([getStormDayBanner(false), 'Light rain today, not a storm.'])('“%s” is kept, two lines at 360 dp', (line) => {
    expect(semiBold(line, typography.bodyStrong.fontSize as number)).toBeGreaterThan(room);
  });
});
