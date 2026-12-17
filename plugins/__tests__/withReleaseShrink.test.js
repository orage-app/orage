const withReleaseShrink = require('../withReleaseShrink');
const appJson = require('../../app.json');

async function run(modResults) {
  const config = withReleaseShrink({ name: 'orage', slug: 'orage' });
  const result = await config.mods.android.gradleProperties({ ...config, modRequest: {}, modResults });
  return result.modResults;
}

describe('withReleaseShrink', () => {
  it('turns on R8 and resource shrinking for release builds', async () => {
    const props = await run([{ type: 'property', key: 'android.enablePngCrunchInReleaseBuilds', value: 'true' }]);
    expect(props).toEqual(
      expect.arrayContaining([
        { type: 'property', key: 'android.enableMinifyInReleaseBuilds', value: 'true' },
        { type: 'property', key: 'android.enableShrinkResourcesInReleaseBuilds', value: 'true' },
        { type: 'property', key: 'android.enablePngCrunchInReleaseBuilds', value: 'true' },
      ])
    );
  });

  it('replaces an existing value instead of adding a second line', async () => {
    const props = await run([{ type: 'property', key: 'android.enableMinifyInReleaseBuilds', value: 'false' }]);
    const minify = props.filter((p) => p.key === 'android.enableMinifyInReleaseBuilds');
    expect(minify).toEqual([{ type: 'property', key: 'android.enableMinifyInReleaseBuilds', value: 'true' }]);
  });

  it('is in the app config', () => {
    expect(appJson.expo.plugins).toContain('./plugins/withReleaseShrink');
  });
});
