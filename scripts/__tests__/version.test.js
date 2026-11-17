const pkg = require('../../package.json');
const { expo } = require('../../app.json');

// One version for everything: app.json's `version` (x.y.z), package.json the same, and the build numbers
// derived from it as x * 10000 + y * 100 + z (1.0.0 → 10000, 1.2.3 → 10203), plus an upload number below. Play, the App Store and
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

  // Play and TestFlight both refuse a second upload with the same number, so each upload of one version
  // (a test build) gets an upload number, the same on both: iOS adds it as .1, .2, … (10000, 10000.1;
  // Apple compares each part as a number), Android as the last two digits (1000000, 1000001). The
  // version shown stays x.y.z, and the release is whichever upload passed the tests, on every store.
  const iosUpload = () => {
    const [base, upload, ...rest] = expo.ios.buildNumber.split('.');
    expect(base).toBe(String(toBuildNumber(expo.version)));
    expect(rest).toEqual([]);
    if (upload !== undefined) expect(upload).toMatch(/^[1-9]\d?$/);
    return upload === undefined ? 0 : Number(upload);
  };

  it('the iOS buildNumber is the version\'s number, with an optional upload number', () => {
    iosUpload();
  });

  it('the Android versionCode is the version\'s number then the same upload number in two digits', () => {
    expect(expo.android.versionCode).toBe(toBuildNumber(expo.version) * 100 + iosUpload());
  });

  it('keeps the Android versionCode under Play\'s limit for any x.y.z', () => {
    expect(toBuildNumber('99.99.99') * 100 + 99).toBeLessThan(2100000000);
  });

  // No encryption (no internet at all), so App Store Connect never asks the export question per upload.
  it('declares no non-exempt encryption for iOS', () => {
    expect(expo.ios.config.usesNonExemptEncryption).toBe(false);
  });

  it('derives the number from each part', () => {
    expect(toBuildNumber('1.0.0')).toBe(10000);
    expect(toBuildNumber('1.2.3')).toBe(10203);
    expect(toBuildNumber('2.10.0')).toBe(21000);
  });
});
