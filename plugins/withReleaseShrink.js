// Smaller release builds: R8 shrinks and minifies the Java / Kotlin code and drops unused
// resources (the arm64 APK of 1.0.0 carried 24.5 MB of unminified code). Debug builds are
// untouched. Libraries ship their own keep rules; any rule Orage needs goes in
// android/app/proguard-rules.pro through this plugin.
const { withGradleProperties } = require('expo/config-plugins');

const PROPERTIES = {
  'android.enableMinifyInReleaseBuilds': 'true',
  'android.enableShrinkResourcesInReleaseBuilds': 'true',
};

function withReleaseShrink(config) {
  return withGradleProperties(config, (config) => {
    for (const [key, value] of Object.entries(PROPERTIES)) {
      config.modResults = config.modResults.filter((item) => !(item.type === 'property' && item.key === key));
      config.modResults.push({ type: 'property', key, value });
    }
    return config;
  });
}

module.exports = withReleaseShrink;
module.exports.PROPERTIES = PROPERTIES;
