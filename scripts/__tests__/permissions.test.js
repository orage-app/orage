const { ALLOWED_PERMISSIONS, listPermissions, findUnexpectedPermissions } = require('../permissions');
const withReleaseNoInternet = require('../../plugins/withReleaseNoInternet');
const appJson = require('../../app.json');

const manifest = (...lines) => `<manifest xmlns:android="http://schemas.android.com/apk/res/android">\n${lines.join('\n')}\n</manifest>`;
const permission = (name) => `    <uses-permission android:name="${name}" />`;

describe('release permissions', () => {
  it('lists what a manifest asks for, leaving out comments and removed ones', () => {
    const text = manifest(
      permission('android.permission.VIBRATE'),
      '    <!-- <uses-permission android:name="com.android.launcher.permission.INSTALL_SHORTCUT" /> -->',
      '    <uses-permission android:name="android.permission.INTERNET" tools:node="remove" />',
      '    <uses-permission-sdk-23 android:name="android.permission.CAMERA" />'
    );
    expect(listPermissions(text)).toEqual(['android.permission.VIBRATE', 'android.permission.CAMERA']);
  });

  it('allows only notifications, reboot, haptics and the receiver permission', () => {
    const text = manifest(
      ...ALLOWED_PERMISSIONS.map(permission),
      permission('android.permission.ACCESS_NETWORK_STATE'),
      permission('com.sec.android.provider.badge.permission.READ')
    );
    expect(findUnexpectedPermissions(text)).toEqual([
      'android.permission.ACCESS_NETWORK_STATE',
      'com.sec.android.provider.badge.permission.READ',
    ]);
    expect(findUnexpectedPermissions(manifest(...ALLOWED_PERMISSIONS.map(permission)))).toEqual([]);
  });

  it('removes the network permissions in release and the launcher badge ones everywhere', () => {
    expect(withReleaseNoInternet.RELEASE_MANIFEST).toContain(
      'android:name="android.permission.ACCESS_NETWORK_STATE" tools:node="remove"'
    );
    const blocked = appJson.expo.android.blockedPermissions;
    expect(blocked).toContain('android.permission.READ_APP_BADGE');
    expect(blocked).toContain('com.sec.android.provider.badge.permission.WRITE');
    expect(blocked).toContain('me.everything.badger.permission.BADGE_COUNT_WRITE');
    expect(blocked.filter((name) => ALLOWED_PERMISSIONS.includes(name))).toEqual([]);
  });

  it('allows the receiver permission under the app id', () => {
    expect(ALLOWED_PERMISSIONS).toContain(`${appJson.expo.android.package}.DYNAMIC_RECEIVER_NOT_EXPORTED_PERMISSION`);
  });
});
