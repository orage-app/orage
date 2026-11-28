// Store screenshots with a caption: each phone screenshot becomes a store image on the brand
// blue, the caption from storeCaptions.js above it in Fraunces, the screenshot below as a
// rounded card. App Store: 1320 × 2868 (the 6.9″ iPhone size). `--play`: 1080 × 1920 (9:16; Play
// refuses a long side over twice the short one, and features 9:16 shots), also for F-Droid.
//
// `npm run store-shots -- [--play] <folder> [out folder]`: the folder holds `en-1.png` … `fr-7.png`,
// the number being the caption's place in storeCaptions.js. Out folder: `<folder>/store`.
// Renders with headless Chromium: $CHROME, else Playwright's or the system's.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import sharp from 'sharp';

const require = createRequire(import.meta.url);
const { STORE_CAPTIONS, parseShotName } = require('./storeCaptions.js');

// Sizes in px. The card is as wide as `card.width`, narrower if the screenshot wouldn't fit above
// `card.bottom` otherwise (unless it bleeds off the bottom edge).
const FORMATS = {
  appStore: { width: 1320, height: 2868, caption: { top: 150, height: 420, side: 80, size: 118 }, card: { top: 640, width: 1000, bottom: 56, radius: 64 } },
  // Play's 9:16 is shorter than a phone screen: the card runs off the bottom edge.
  play: { width: 1080, height: 1920, caption: { top: 50, height: 300, side: 60, size: 84 }, card: { top: 380, width: 880, bleed: true, radius: 44 } },
};
const BRAND_BLUE = '#D9E3F0'; // as app.json and build-app-icon.mjs
const INK = '#12131c'; // orage.app's --og-ink (the emphasis)
const INK_2 = '#2a2c36'; // orage.app's --og-ink-2 (the rest of a heading)

const fontUrl = (file) => pathToFileURL(require.resolve(`@expo-google-fonts/fraunces/${file}`)).href;

function findChrome() {
  if (process.env.CHROME) return process.env.CHROME;
  const cache = path.join(os.homedir(), '.cache', 'ms-playwright');
  if (fs.existsSync(cache)) {
    const shells = fs
      .readdirSync(cache)
      .filter((name) => name.startsWith('chromium_headless_shell-'))
      .sort((a, b) => Number(b.split('-')[1]) - Number(a.split('-')[1]));
    for (const shell of shells) {
      const dir = path.join(cache, shell);
      for (const sub of fs.readdirSync(dir)) {
        const bin = path.join(dir, sub, 'chrome-headless-shell');
        if (fs.existsSync(bin)) return bin;
      }
    }
  }
  for (const bin of [
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/usr/bin/chromium',
    '/usr/bin/google-chrome',
  ]) {
    if (fs.existsSync(bin)) return bin;
  }
  throw new Error('No Chromium found: set CHROME to a Chrome or Chromium binary.');
}

const escape = (text) => text.replace(/&/g, '&amp;').replace(/</g, '&lt;');

function cardWidth(format, shotWidth, shotHeight) {
  const { card, height } = format;
  if (card.bleed) return card.width;
  return Math.min(card.width, Math.floor(((height - card.top - card.bottom) * shotWidth) / shotHeight));
}

function pageHtml(format, shotUrl, [first, second], width) {
  const { caption, card } = format;
  return `<!doctype html><html><head><meta charset="utf-8"><style>
/* As orage.app's headings (.og-h2 / .og-em): Fraunces 300 light, the emphasis 800 extra-bold italic in a darker ink. */
@font-face { font-family: Fraunces; font-weight: 300; src: url(${fontUrl('300Light/Fraunces_300Light.ttf')}); }
@font-face { font-family: Fraunces; font-weight: 800; font-style: italic; src: url(${fontUrl('800ExtraBold_Italic/Fraunces_800ExtraBold_Italic.ttf')}); }
* { margin: 0; box-sizing: border-box; }
html, body { width: ${format.width}px; height: ${format.height}px; overflow: hidden; background: ${BRAND_BLUE}; }
.caption { position: absolute; left: ${caption.side}px; right: ${caption.side}px; top: ${caption.top}px; height: ${caption.height}px;
  display: flex; flex-direction: column; justify-content: center; align-items: center; }
.line { font-family: Fraunces; font-weight: 300; color: ${INK_2}; font-size: ${caption.size}px; line-height: 1.23;
  letter-spacing: -0.02em; white-space: nowrap; text-align: center; }
.line.second { font-style: italic; font-weight: 800; color: ${INK}; }
img { position: absolute; left: ${(format.width - width) / 2}px; top: ${card.top}px; width: ${width}px;
  border-radius: ${card.radius}px; box-shadow: 0 ${card.radius / 2}px ${card.radius * 1.25}px rgba(15, 23, 42, 0.18); }
</style></head><body>
<div class="caption"><div class="line">${escape(first)}</div><div class="line second">${escape(second)}</div></div>
<img src="${shotUrl}">
<script>
  // Shrink both lines together until the longer one fits the width.
  document.fonts.ready.then(() => {
    const lines = [...document.querySelectorAll('.line')];
    const max = document.querySelector('.caption').clientWidth;
    let size = ${caption.size};
    while (size > 60 && lines.some((line) => line.scrollWidth > max)) {
      size -= 2;
      lines.forEach((line) => (line.style.fontSize = size + 'px'));
    }
  });
</script>
</body></html>`;
}

async function render(chrome, format, shotPath, caption, outPath, workDir) {
  const { width: WIDTH, height: HEIGHT } = format;
  const meta = await sharp(shotPath).metadata();
  const width = cardWidth(format, meta.width, meta.height);
  if (meta.width < width) {
    console.warn(`  ${path.basename(shotPath)}: ${meta.width} px wide, enlarged to ${width} (take it at the device's full size)`);
  }
  const htmlPath = path.join(workDir, 'page.html');
  const rawPath = path.join(workDir, 'raw.png');
  fs.writeFileSync(htmlPath, pageHtml(format, pathToFileURL(path.resolve(shotPath)).href, caption, width));
  execFileSync(
    chrome,
    [
      '--headless',
      '--no-sandbox',
      '--hide-scrollbars',
      '--allow-file-access-from-files',
      '--force-device-scale-factor=1',
      '--virtual-time-budget=3000',
      `--window-size=${WIDTH},${HEIGHT}`,
      `--screenshot=${rawPath}`,
      pathToFileURL(htmlPath).href,
    ],
    { stdio: 'ignore' },
  );
  // The App Store refuses screenshots with an alpha channel.
  const out = await sharp(rawPath).flatten({ background: BRAND_BLUE }).removeAlpha().png().toBuffer({ resolveWithObject: true });
  if (out.info.width !== WIDTH || out.info.height !== HEIGHT) {
    throw new Error(`${path.basename(shotPath)}: rendered ${out.info.width} × ${out.info.height}, not ${WIDTH} × ${HEIGHT}`);
  }
  fs.writeFileSync(outPath, out.data);
}

async function main() {
  const args = process.argv.slice(2);
  const format = args.includes('--play') ? FORMATS.play : FORMATS.appStore;
  const [inDir, outArg] = args.filter((arg) => arg !== '--play');
  if (!inDir) {
    console.error('Usage: npm run store-shots -- [--play] <folder with en-1.png … fr-7.png> [out folder]');
    process.exit(1);
  }
  const outDir = outArg ?? path.join(inDir, 'store');
  const shots = fs
    .readdirSync(inDir)
    .map((name) => ({ name, shot: parseShotName(name) }))
    .filter(({ name, shot }) => {
      if (!shot && name.toLowerCase().endsWith('.png')) console.warn(`  skipped ${name} (name it en-1.png … fr-${STORE_CAPTIONS.length}.png)`);
      return shot;
    });
  if (shots.length === 0) {
    console.error(`No en-N.png / fr-N.png in ${inDir}`);
    process.exit(1);
  }
  fs.mkdirSync(outDir, { recursive: true });
  const chrome = findChrome();
  const workDir = fs.mkdtempSync(path.join(os.tmpdir(), 'orage-store-shots-'));
  try {
    for (const { name, shot } of shots) {
      const outName = `${shot.lang}-${String(shot.index + 1).padStart(2, '0')}.png`;
      await render(chrome, format, path.join(inDir, name), STORE_CAPTIONS[shot.index][shot.lang], path.join(outDir, outName), workDir);
      console.log(`  ${name} → ${path.join(outDir, outName)}`);
    }
  } finally {
    fs.rmSync(workDir, { recursive: true, force: true });
  }
}

await main();
