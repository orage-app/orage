// Gives the debug (dev) build its own Android id and name, so it installs next to the release
// build instead of replacing it: "orage dev" (app.orage.dev) beside "orage" (app.orage).
// Each one keeps its own data, permissions and notifications.
const fs = require('fs');
const path = require('path');
const { withAppBuildGradle, withDangerousMod } = require('expo/config-plugins');

const SUFFIX = '.dev';
const DEV_NAME_SUFFIX = ' dev';

function withDebugIdSuffix(config) {
  return withAppBuildGradle(config, (config) => {
    const gradle = config.modResults.contents;
    if (!gradle.includes(`applicationIdSuffix "${SUFFIX}"`)) {
      config.modResults.contents = gradle.replace(
        /buildTypes\s*{\s*debug\s*{/,
        (match) => `${match}\n            applicationIdSuffix "${SUFFIX}"`
      );
    }
    return config;
  });
}

// The debug source set's strings override the main ones for the debug build only.
function withDebugAppName(config) {
  return withDangerousMod(config, [
    'android',
    (config) => {
      const dir = path.join(config.modRequest.platformProjectRoot, 'app/src/debug/res/values');
      fs.mkdirSync(dir, { recursive: true });
      fs.writeFileSync(
        path.join(dir, 'strings.xml'),
        `<resources>\n  <string name="app_name">${config.name}${DEV_NAME_SUFFIX}</string>\n</resources>\n`
      );
      return config;
    },
  ]);
}

module.exports = (config) => withDebugAppName(withDebugIdSuffix(config));
