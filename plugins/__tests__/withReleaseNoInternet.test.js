const fs = require('fs');
const os = require('os');
const path = require('path');
const withReleaseNoInternet = require('../withReleaseNoInternet');
const appJson = require('../../app.json');

describe('withReleaseNoInternet', () => {
  it('writes a release manifest that removes INTERNET', async () => {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), 'orage-plugin-'));
    const config = withReleaseNoInternet({ name: 'orage', slug: 'orage' });
    await config.mods.android.dangerous({ ...config, modRequest: { platformProjectRoot: root }, modResults: {} });

    const manifest = fs.readFileSync(path.join(root, 'app/src/release/AndroidManifest.xml'), 'utf8');
    expect(manifest).toContain('android:name="android.permission.INTERNET" tools:node="remove"');
    expect(manifest).not.toContain('VIBRATE');
    fs.rmSync(root, { recursive: true });
  });

  it('is in the app config, with the unused permissions blocked', () => {
    expect(appJson.expo.plugins).toContain('./plugins/withReleaseNoInternet');
    expect(appJson.expo.android.blockedPermissions).toEqual(
      expect.arrayContaining([
        'android.permission.SYSTEM_ALERT_WINDOW',
        'android.permission.READ_EXTERNAL_STORAGE',
        'android.permission.WRITE_EXTERNAL_STORAGE',
      ])
    );
  });
});
