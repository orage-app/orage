const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const os = require('os');
const { addSceneLifecycle, SCENE_MANIFEST } = require('../withSceneLifecycle');
const appJson = require('../../app.json');

// Expo SDK 57's own AppDelegate.swift, from the template prebuild starts from.
function templateAppDelegate() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'expo-template-'));
  const tgz = require.resolve('expo/template.tgz');
  execFileSync('tar', ['-xzf', tgz, '-C', dir, 'package/ios/HelloWorld/AppDelegate.swift']);
  return fs.readFileSync(path.join(dir, 'package/ios/HelloWorld/AppDelegate.swift'), 'utf8');
}

describe('withSceneLifecycle', () => {
  const template = templateAppDelegate();
  const edited = addSceneLifecycle(template);

  it('makes the AppDelegate hand its React Native factory to the scene delegate', () => {
    expect(edited).toContain('class AppDelegate: ExpoAppDelegate, ExpoReactNativeFactoryProvider {');
    expect(edited).toContain('var window: UIWindow?');
    expect(edited).toContain('var reactNativeFactory: RCTReactNativeFactory?');
    expect(edited).toContain('reactNativeFactory = factory');
  });

  it('no longer makes the window or starts React Native itself (the scene does)', () => {
    expect(edited).not.toContain('UIWindow(frame: UIScreen.main.bounds)');
    expect(edited).not.toContain('startReactNative');
    expect(edited).toContain('return super.application(application, didFinishLaunchingWithOptions: launchOptions)');
  });

  it('keeps the links and the bundle as they were', () => {
    expect(edited).toContain('RCTLinkingManager.application(app, open: url, options: options)');
    expect(edited).toContain('class ReactNativeDelegate: ExpoReactNativeFactoryDelegate {');
  });

  it('runs twice without changing anything more', () => {
    expect(addSceneLifecycle(edited)).toBe(edited);
  });

  it('fails loudly when the template changes shape', () => {
    expect(() => addSceneLifecycle(template.replace('factory.startReactNative(', 'factory.start('))).toThrow(
      /no longer has the shape/,
    );
  });

  it("declares one window scene with Expo's scene delegate", () => {
    const [scene] = SCENE_MANIFEST.UISceneConfigurations.UIWindowSceneSessionRoleApplication;
    expect(SCENE_MANIFEST.UIApplicationSupportsMultipleScenes).toBe(false);
    expect(scene.UISceneDelegateClassName).toBe('EXExpoAppSceneDelegate');
  });

  it("matches the scene delegate's Objective-C name in the installed Expo", () => {
    const swift = fs.readFileSync(
      path.join(path.dirname(require.resolve('expo/package.json')), 'ios/AppDelegates/ExpoAppSceneDelegate.swift'),
      'utf8',
    );
    expect(swift).toContain('@objc(EXExpoAppSceneDelegate)');
  });

  it('is in app.json', () => {
    expect(appJson.expo.plugins).toContain('./plugins/withSceneLifecycle');
  });
});
