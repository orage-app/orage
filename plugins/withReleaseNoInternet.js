// Orage never goes online: the release build drops the INTERNET and ACCESS_NETWORK_STATE (from
// expo-image) permissions (the release source set's manifest outranks main and the libraries').
// Dev builds keep them, since they load the bundle from Metro.
const fs = require('fs');
const path = require('path');
const { withDangerousMod } = require('expo/config-plugins');

const RELEASE_MANIFEST = `<manifest xmlns:android="http://schemas.android.com/apk/res/android" xmlns:tools="http://schemas.android.com/tools">
  <uses-permission android:name="android.permission.INTERNET" tools:node="remove"/>
  <uses-permission android:name="android.permission.ACCESS_NETWORK_STATE" tools:node="remove"/>
</manifest>
`;

function withReleaseNoInternet(config) {
  return withDangerousMod(config, [
    'android',
    (config) => {
      const dir = path.join(config.modRequest.platformProjectRoot, 'app/src/release');
      fs.mkdirSync(dir, { recursive: true });
      fs.writeFileSync(path.join(dir, 'AndroidManifest.xml'), RELEASE_MANIFEST);
      return config;
    },
  ]);
}

module.exports = withReleaseNoInternet;
module.exports.RELEASE_MANIFEST = RELEASE_MANIFEST;
