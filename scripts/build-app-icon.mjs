// Renders assets/brand/orage-icon.svg into the app icon, Android adaptive layers, splash image and
// Android notification icon.
// Usage: npm run app-icon (then `npx expo prebuild --clean` to push them into the native projects)
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';

const ROOT = path.resolve(import.meta.dirname, '..');
const SOURCE = path.join(ROOT, 'assets/brand/orage-icon.svg');
const ASSETS = path.join(ROOT, 'assets');
const SIZE = 1024;
const INK = '#0f172a'; // colors.textPrimary
// Brand blue (not an app theme colour), also the splash, adaptive icon and notification colour in app.json.
const BACKGROUND = '#D9E3F0';
// Extra width (viewBox units, out of 90) given to the logo's strokes where it's drawn as one flat
// shape (notification, themed icon): the thin hand-drawn lines get lost at status bar size.
const BOLD = 2;

// The logo is filled shapes, not strokes: an outline in the same colour widens every line by `bold`.
// The viewBox grows by just the outline's half width (and a hair for anti-aliasing) so it isn't
// clipped; a wider margin (3 units) shrank the notification logo from 80 to 76px (TEST_FINDINGS).
function glyphSvg(color, bold = 0) {
  const svg = fs.readFileSync(SOURCE, 'utf8').replaceAll('#0A0A0A', color);
  if (!bold) return svg;
  const pad = bold / 2 + 0.25;
  return svg
    .replace(/<path /g, `<path stroke="${color}" stroke-width="${bold}" stroke-linejoin="round" stroke-linecap="round" `)
    .replace('viewBox="0 0 90 90"', `viewBox="${-pad} ${-pad} ${90 + 2 * pad} ${90 + 2 * pad}"`);
}

async function glyph(size, color = INK, bold = 0) {
  return sharp(Buffer.from(glyphSvg(color, bold)), { density: 600 })
    .resize(size, size, { fit: 'contain', background: '#0000' })
    .png()
    .toBuffer();
}

async function onCanvas(glyphRatio, background, bold = 0) {
  const size = Math.round(SIZE * glyphRatio);
  const offset = Math.round((SIZE - size) / 2);
  const base = sharp({ create: { width: SIZE, height: SIZE, channels: 4, background: background ?? '#0000' } });
  return base.composite([{ input: await glyph(size, INK, bold), left: offset, top: offset }]).png();
}

// iOS / generic icon: glyph on the brand blue.
await (await onCanvas(0.62, BACKGROUND)).toFile(path.join(ASSETS, 'icon.png'));
// Android adaptive: the launcher crops to a circle/squircle, keep the glyph inside the safe zone.
// The background is app.json's backgroundColor; the themed (monochrome) icon gets the bold glyph.
await (await onCanvas(0.5, null)).toFile(path.join(ASSETS, 'android-icon-foreground.png'));
await (await onCanvas(0.5, null, BOLD)).toFile(path.join(ASSETS, 'android-icon-monochrome.png'));
// Splash: glyph alone, drawn on the splash background color from app.json.
await (await onCanvas(0.9, null)).toFile(path.join(ASSETS, 'splash-icon.png'));
await sharp(await glyph(48)).png().toFile(path.join(ASSETS, 'favicon.png'));
// Android notification icon: Android keeps only the shape, so the bold glyph is drawn all white, 96px.
await sharp(await glyph(80, '#FFFFFF', BOLD))
  .extend({ top: 8, bottom: 8, left: 8, right: 8, background: '#0000' })
  .png()
  .toFile(path.join(ASSETS, 'notification-icon.png'));

console.log('Wrote icon, adaptive icon layers, splash, favicon and notification icon to assets/');
