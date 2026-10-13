const pkg = require('../../package.json');
const { expo } = require('../../app.json');

// One version for everything: app.json's `version` (x.y.z), package.json the same, and the build numbers
// derived from it as x * 10000 + y * 100 + z (1.0.0 → 10000, 1.2.3 → 10203). Play, the App Store and
// F-Droid only need a number that goes up; deriving it means a release can't forget to bump it.
const toBuildNumber = (version) => {
  const [major, minor, patch] = version.split('.').map(Number);
  return major * 10000 + minor * 100 + patch;
};

describe('version scheme', () => {
  it('the version is x.y.z, with minor and patch under 100', () => {
    expect(expo.version).toMatch(/^\d+\.\d{1,2}\.\d{1,2}$/);
  });

  it('package.json has the same version', () => {
    expect(pkg.version).toBe(expo.version);
  });

  it('the Android versionCode is derived from the version', () => {
    expect(expo.android.versionCode).toBe(toBuildNumber(expo.version));
  });

  it('the iOS buildNumber is the same number', () => {
    expect(expo.ios.buildNumber).toBe(String(toBuildNumber(expo.version)));
  });

  it('derives the number from each part', () => {
    expect(toBuildNumber('1.0.0')).toBe(10000);
    expect(toBuildNumber('1.2.3')).toBe(10203);
    expect(toBuildNumber('2.10.0')).toBe(21000);
  });
});
