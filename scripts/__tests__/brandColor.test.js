const fs = require('node:fs');
const path = require('node:path');
const { expo } = require('../../app.json');

// The brand blue lives in two places (AGENTS gotcha): the icon script and app.json (splash, adaptive
// icon background, notification colour). Lightened from #C2D1E5 to #D9E3F0 (TEST_FINDINGS P1, user).
const BRAND = '#D9E3F0';

describe('brand blue', () => {
  it('is the same in the icon script and in app.json', () => {
    const script = fs.readFileSync(path.join(__dirname, '../build-app-icon.mjs'), 'utf8');
    expect(script).toMatch(`const BACKGROUND = '${BRAND}';`);
    const json = JSON.stringify(expo);
    const colours = json.match(/"(?:backgroundColor|color)":"#[0-9A-Fa-f]{6}"/g);
    expect(colours.length).toBeGreaterThanOrEqual(3);
    for (const c of colours) expect(c.toUpperCase()).toContain(BRAND);
  });
});
