// Renders mockups/orage-icon.svg into the app icon, Android adaptive layers, splash image and
// Android notification icon.
// Usage: npm run app-icon (then `npx expo prebuild --clean` to push them into the native projects)
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';

const ROOT = path.resolve(import.meta.dirname, '..');
const SOURCE = path.join(ROOT, 'mockups/orage-icon.svg');
const ASSETS = path.join(ROOT, 'assets');
const SIZE = 1024;
const INK = '#0f172a'; // colors.textPrimary
// Top of gradients.season.spring, so the icon matches the app's first screen.
const SKY = ['#b6dbf2', '#ddeef8', '#fbf3f2', '#fdf4de'];

const glyphSvg = fs.readFileSync(SOURCE, 'utf8').replaceAll('#0A0A0A', INK);

async function glyph(size) {
  return sharp(Buffer.from(glyphSvg), { density: 600 }).resize(size, size, { fit: 'contain', background: '#0000' }).png().toBuffer();
}

function sky() {
  const stops = SKY.map((c, i) => `<stop offset="${i / (SKY.length - 1)}" stop-color="${c}"/>`).join('');
  return Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${SIZE}" height="${SIZE}"><defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1">${stops}</linearGradient></defs><rect width="100%" height="100%" fill="url(#g)"/></svg>`,
  );
}

async function onCanvas(glyphRatio, background) {
  const size = Math.round(SIZE * glyphRatio);
  const offset = Math.round((SIZE - size) / 2);
  const base = background
    ? sharp(background)
    : sharp({ create: { width: SIZE, height: SIZE, channels: 4, background: '#0000' } });
  return base.composite([{ input: await glyph(size), left: offset, top: offset }]).png();
}

// iOS / generic icon: glyph on the spring sky.
await (await onCanvas(0.62, sky())).toFile(path.join(ASSETS, 'icon.png'));
// Android adaptive: the launcher crops to a circle/squircle, keep the glyph inside the safe zone.
await sharp(sky()).png().toFile(path.join(ASSETS, 'android-icon-background.png'));
await (await onCanvas(0.5, null)).toFile(path.join(ASSETS, 'android-icon-foreground.png'));
await (await onCanvas(0.5, null)).toFile(path.join(ASSETS, 'android-icon-monochrome.png'));
// Splash: glyph alone, drawn on the splash background color from app.json.
await (await onCanvas(0.9, null)).toFile(path.join(ASSETS, 'splash-icon.png'));
await sharp(await glyph(48)).png().toFile(path.join(ASSETS, 'favicon.png'));
// Android notification icon: Android keeps only the shape, so the glyph is drawn all white, 96px.
const whiteGlyph = fs.readFileSync(SOURCE, 'utf8').replaceAll('#0A0A0A', '#FFFFFF');
await sharp(Buffer.from(whiteGlyph), { density: 600 })
  .resize(80, 80, { fit: 'contain', background: '#0000' })
  .extend({ top: 8, bottom: 8, left: 8, right: 8, background: '#0000' })
  .png()
  .toFile(path.join(ASSETS, 'notification-icon.png'));

console.log('Wrote icon, adaptive icon layers, splash, favicon and notification icon to assets/');
