// iOS 27: an app built with the iOS 27 SDK (Xcode 27) must use the scene life cycle, or UIKit
// stops it at launch (10000.3 crashed on iOS 27.2: _UIApplicationEvaluateRuntimeIssueForNoSceneLifecycleAdoption).
// Expo SDK 57 ships the scene delegate (ExpoAppSceneDelegate, Objective-C name EXExpoAppSceneDelegate)
// but its template doesn't use it yet. This plugin declares it in Info.plist, and the AppDelegate
// hands it the React Native factory (ExpoReactNativeFactoryProvider) instead of making the window
// itself: the scene delegate makes the window and starts React Native in it. iOS only.
const { withAppDelegate, withInfoPlist } = require('expo/config-plugins');

const SCENE_MANIFEST = {
  UIApplicationSupportsMultipleScenes: false,
  UISceneConfigurations: {
    UIWindowSceneSessionRoleApplication: [
      {
        UISceneConfigurationName: 'Default Configuration',
        UISceneDelegateClassName: 'EXExpoAppSceneDelegate',
      },
    ],
  },
};

const CLASS_LINE = 'class AppDelegate: ExpoAppDelegate {';
const PROVIDER_CLASS_LINE = 'class AppDelegate: ExpoAppDelegate, ExpoReactNativeFactoryProvider {';
// The template's own window and start, which the scene delegate now does.
const WINDOW_START = /\n#if os\(iOS\) \|\| os\(tvOS\)\n\s*window = UIWindow\(frame: UIScreen\.main\.bounds\)\n\s*factory\.startReactNative\([^)]*\)\n#endif\n/;

function addSceneLifecycle(source) {
  if (source.includes(PROVIDER_CLASS_LINE)) {
    return source;
  }
  if (!source.includes(CLASS_LINE) || !WINDOW_START.test(source)) {
    throw new Error(
      'withSceneLifecycle: AppDelegate.swift no longer has the shape this plugin edits (Expo template changed); ' +
        'check whether Expo now sets up the scene life cycle itself and update or drop the plugin.',
    );
  }
  return source.replace(CLASS_LINE, PROVIDER_CLASS_LINE).replace(WINDOW_START, '\n');
}

function withSceneLifecycle(config) {
  config = withInfoPlist(config, (config) => {
    config.modResults.UIApplicationSceneManifest = SCENE_MANIFEST;
    return config;
  });
  return withAppDelegate(config, (config) => {
    if (config.modResults.language !== 'swift') {
      throw new Error('withSceneLifecycle: expected a Swift AppDelegate');
    }
    config.modResults.contents = addSceneLifecycle(config.modResults.contents);
    return config;
  });
}

module.exports = withSceneLifecycle;
module.exports.addSceneLifecycle = addSceneLifecycle;
module.exports.SCENE_MANIFEST = SCENE_MANIFEST;
