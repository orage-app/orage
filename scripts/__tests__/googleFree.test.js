const fs = require('fs');
const path = require('path');
const { findForbidden } = require('../googleFree');
const pkg = require('../../package.json');

const root = path.join(__dirname, '..', '..');
const nodeModules = path.join(root, 'node_modules');

// Every installed package with Android code (scoped ones included).
function androidPackages() {
  const names = [];
  for (const entry of fs.readdirSync(nodeModules)) {
    if (entry.startsWith('@')) {
      for (const sub of fs.readdirSync(path.join(nodeModules, entry))) names.push(`${entry}/${sub}`);
    } else {
      names.push(entry);
    }
  }
  return names.filter((name) => fs.existsSync(path.join(nodeModules, name, 'android')));
}

// Dependencies only in debug builds never reach the release APK.
const isDebugOnly = (line) => /^\s*(debugOnly|debugImplementation|debugApi)\b/.test(line);

describe('Google libraries', () => {
  it('are recognised by the guard, and other com.google libraries are not', () => {
    expect(findForbidden("implementation 'com.google.firebase:firebase-messaging:25.0.1'")).toHaveLength(1);
    expect(findForbidden('com.google.android.gms:play-services-base:18.1.0')).toHaveLength(1);
    expect(findForbidden("implementation 'com.android.installreferrer:installreferrer:2.2'")).toHaveLength(1);
    expect(findForbidden('<action android:name="com.google.firebase.MESSAGING_EVENT" />')).toHaveLength(1);
    expect(findForbidden('com.google.android.material:material:1.12.0\ncom.google.guava:guava:33')).toEqual([]);
  });

  it('are absent from the release dependencies and manifests of every native package', () => {
    const found = [];
    for (const name of androidPackages()) {
      const dir = path.join(nodeModules, name, 'android');
      for (const file of ['build.gradle', 'build.gradle.kts', 'src/main/AndroidManifest.xml']) {
        const filePath = path.join(dir, file);
        if (!fs.existsSync(filePath)) continue;
        const lines = findForbidden(fs.readFileSync(filePath, 'utf8')).filter((line) => !isDebugOnly(line));
        found.push(...lines.map((line) => `${name}/android/${file}: ${line.trim()}`));
      }
    }
    expect(found).toEqual([]);
  });

  it('are not named in the app manifest by the expo-notifications config plugin', () => {
    // It used to copy the notification icon and colour under Firebase's keys too.
    const plugin = fs.readFileSync(
      path.join(nodeModules, 'expo-notifications/plugin/build/withNotificationsAndroid.js'),
      'utf8'
    );
    expect(plugin).not.toMatch(/addMetaDataItemToMainApplication\(mainApplication, exports\.META_DATA_FCM/);
  });

  it('stay out because the patches run on install and Expo modules build from source', () => {
    // The prebuilt Expo modules (local-maven-repo) were compiled before the patches.
    expect(pkg.scripts.postinstall).toBe('patch-package');
    expect(pkg.expo.autolinking.android.buildFromSource).toEqual(['.*']);
    const patches = fs.readdirSync(path.join(root, 'patches'));
    expect(patches).toEqual(
      expect.arrayContaining([
        expect.stringMatching(/^expo-notifications\+/),
        expect.stringMatching(/^expo-application\+/),
      ])
    );
  });
});
