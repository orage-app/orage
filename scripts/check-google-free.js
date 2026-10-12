// Checks the Android release build for Google libraries (see googleFree.js): the release
// dependency tree, and the merged manifest of the last release build if there is one.
// Run after `npx expo prebuild --platform android`: `npm run check:google-free`.
const { execFileSync } = require('child_process');
const fs = require('fs');
const path = require('path');
const { findForbidden } = require('./googleFree');

const androidDir = path.join(__dirname, '..', 'android');
const manifestPath = path.join(
  androidDir,
  'app/build/intermediates/merged_manifest/release/processReleaseMainManifest/AndroidManifest.xml'
);

const deps = execFileSync(
  './gradlew',
  [':app:dependencies', '--configuration', 'releaseRuntimeClasspath', '-q'],
  { cwd: androidDir, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 }
);
const found = findForbidden(deps).map((line) => `dependency: ${line.trim()}`);

if (fs.existsSync(manifestPath)) {
  const manifest = fs.readFileSync(manifestPath, 'utf8');
  found.push(...findForbidden(manifest).map((line) => `manifest: ${line.trim()}`));
} else {
  console.log('No release manifest yet (build the release APK to check it too).');
}

if (found.length > 0) {
  console.error(`Google libraries found in the release build:\n${[...new Set(found)].join('\n')}`);
  process.exit(1);
}
console.log('Release build is free of Google libraries.');
