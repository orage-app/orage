const { addReleaseSigning } = require('../withReleaseSigning');
const appJson = require('../../app.json');

// The parts of Expo's generated android/app/build.gradle (SDK 57) the plugin edits.
const GRADLE = `def jscFlavor = 'io.github.react-native-community:jsc-android:2026004.+'

android {
    namespace 'app.orage'
    signingConfigs {
        debug {
            storeFile file('debug.keystore')
            storePassword 'android'
            keyAlias 'androiddebugkey'
            keyPassword 'android'
        }
    }
    buildTypes {
        debug {
            signingConfig signingConfigs.debug
        }
        release {
            // Caution! In production, you need to generate your own keystore file.
            // see https://reactnative.dev/docs/signed-apk-android.
            signingConfig signingConfigs.debug
            minifyEnabled enableMinifyInReleaseBuilds
        }
    }
}
`;

describe('withReleaseSigning', () => {
  const signed = addReleaseSigning(GRADLE);

  it('reads the key and its password from ~/.orage-keys, before the android block', () => {
    expect(signed.indexOf("new File(System.getProperty('user.home'), '.orage-keys')")).toBeLessThan(signed.indexOf('android {'));
    expect(signed).toContain("new File(orageKeyDir, 'orage-release.keystore')");
    expect(signed).toContain("new File(orageKeyDir, 'password')");
  });

  it('adds a release signing config with the key alias "orage", only when both files are there', () => {
    expect(signed).toMatch(/signingConfigs\s*{\s*if \(orageSigned\) {\s*release {/);
    expect(signed).toContain("keyAlias 'orage'");
  });

  it('signs release with it, falling back to the debug key, and leaves debug alone', () => {
    expect(signed).toMatch(/release\s*{[^}]*signingConfig orageSigned \? signingConfigs\.release : signingConfigs\.debug/);
    expect(signed).toMatch(/debug\s*{\s*signingConfig signingConfigs\.debug\s*}/);
  });

  it('never writes a password or a key into the build file', () => {
    expect(signed).not.toMatch(/storePassword\s+'(?!android')/);
    expect(signed).not.toMatch(/keyPassword\s+'(?!android')/);
    expect(signed).toContain('storePassword password');
  });

  it('runs once, however many prebuilds', () => {
    expect(addReleaseSigning(signed)).toBe(signed);
  });

  it('refuses a build.gradle it no longer recognises, rather than keeping the debug key quietly', () => {
    expect(() => addReleaseSigning(GRADLE.replace('signingConfig signingConfigs.debug\n            minify', 'minify'))).toThrow(
      /expected shape/
    );
  });

  it('is in the app config', () => {
    expect(appJson.expo.plugins).toContain('./plugins/withReleaseSigning');
  });
});
