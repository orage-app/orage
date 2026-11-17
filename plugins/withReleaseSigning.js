// Signs release builds with Orage's own key (stage 6, decided 2026-10-18: one key for Play, GitHub
// Releases and F-Droid's reproducible builds). The key and its password stay outside the repo, on the
// machine that builds releases:
//   ~/.orage-keys/orage-release.keystore   the key (PKCS12, alias "orage", one password for both)
//   ~/.orage-keys/password                 the password alone, no newline needed
// Without both files (a contributor's machine, a fresh checkout) the release build falls back to the
// debug key and says so; Play refuses debug-signed uploads, so such a build can't reach the store.
const { withAppBuildGradle } = require('expo/config-plugins');

const MARKER = '// Orage release signing (withReleaseSigning)';

const LOADER = `${MARKER}
def orageKeyDir = new File(System.getProperty('user.home'), '.orage-keys')
def orageKeystore = new File(orageKeyDir, 'orage-release.keystore')
def orageKeyPassword = new File(orageKeyDir, 'password')
def orageSigned = orageKeystore.exists() && orageKeyPassword.exists()
if (!orageSigned) {
    logger.warn('Orage: no key in ~/.orage-keys, release builds are signed with the debug key')
}
`;

const RELEASE_CONFIG = `
        if (orageSigned) {
            release {
                def password = orageKeyPassword.text.replaceAll(/\\r?\\n\\z/, '')
                storeFile orageKeystore
                storePassword password
                keyAlias 'orage'
                keyPassword password
            }
        }`;

function addReleaseSigning(gradle) {
  if (gradle.includes(MARKER)) return gradle;
  const withLoader = gradle.replace(/^android\s*{/m, (match) => `${LOADER}\n${match}`);
  const withConfig = withLoader.replace(/signingConfigs\s*{/, (match) => `${match}${RELEASE_CONFIG}`);
  const withBuildType = withConfig.replace(
    /(release\s*{[^}]*?)signingConfig signingConfigs\.debug/,
    '$1signingConfig orageSigned ? signingConfigs.release : signingConfigs.debug'
  );
  // Each step must have found its place, or the build would silently keep the debug key.
  if (withLoader === gradle || withConfig === withLoader || withBuildType === withConfig) {
    throw new Error('withReleaseSigning: build.gradle no longer has the expected shape; update the plugin');
  }
  return withBuildType;
}

function withReleaseSigning(config) {
  return withAppBuildGradle(config, (config) => {
    config.modResults.contents = addReleaseSigning(config.modResults.contents);
    return config;
  });
}

module.exports = withReleaseSigning;
module.exports.addReleaseSigning = addReleaseSigning;
