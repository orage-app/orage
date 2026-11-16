const { STORE_CAPTIONS, LANGUAGES, parseShotName } = require('../storeCaptions');

describe('store captions', () => {
  it.each(STORE_CAPTIONS.map((c) => [c.screen, c]))('%s has two lines in each language', (_screen, caption) => {
    for (const lang of LANGUAGES) {
      expect(caption[lang]).toHaveLength(2);
      for (const line of caption[lang]) {
        expect(line.trim()).toBe(line);
        expect(line.length).toBeGreaterThan(0);
        expect(line).not.toMatch(/'/); // curly ’ only
        expect(line).not.toMatch(/ - /); // no hyphen as a dash
      }
    }
  });

  it('fits the App Store’s 10 screenshots', () => {
    expect(STORE_CAPTIONS.length).toBeLessThanOrEqual(10);
  });
});

describe('parseShotName', () => {
  it('reads the language and the caption number', () => {
    expect(parseShotName('en-1.png')).toEqual({ lang: 'en', index: 0 });
    expect(parseShotName('FR-07.PNG')).toEqual({ lang: 'fr', index: 6 });
  });

  it('refuses other names and numbers without a caption', () => {
    expect(parseShotName('en-0.png')).toBeUndefined();
    expect(parseShotName(`en-${STORE_CAPTIONS.length + 1}.png`)).toBeUndefined();
    expect(parseShotName('de-1.png')).toBeUndefined();
    expect(parseShotName('image.png')).toBeUndefined();
    expect(parseShotName('en-1.jpg')).toBeUndefined();
  });
});
