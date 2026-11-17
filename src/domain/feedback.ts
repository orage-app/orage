import { t } from '../i18n';

// Settings → Send feedback: an email to hello@orage.app, opened in the phone's own email app. It
// carries only what the reader sees before pressing send: the subject, a blank space to write in,
// and one line naming the build (version, upload number, phone system, language), so a report says
// which test build it's about. Nothing from the saved data, and Orage never sends it itself.

export const FEEDBACK_ADDRESS = 'hello@orage.app';

export interface FeedbackBuild {
  version: string; // "1.0.0"
  build: string; // Android versionCode "1000001", iOS buildNumber "10000.1"
  os: 'android' | 'ios';
  osVersion: string; // "15", "18.5"
  languageName: string; // the app's language named in itself: "English", "Français"
}

const SYSTEM_NAMES = { android: 'Android', ios: 'iOS' } as const;

export function feedbackBuildLine({ version, build, os, osVersion, languageName }: FeedbackBuild): string {
  return t('settings.feedbackBuild', { version, build, system: SYSTEM_NAMES[os], osVersion, language: languageName });
}

export function feedbackMailURL(build: FeedbackBuild): string {
  // Two blank lines on top, so the cursor lands in the space to write in, above the build line.
  const body = `\n\n\n${feedbackBuildLine(build)}`;
  const subject = encodeURIComponent(t('settings.feedbackSubject'));
  return `mailto:${FEEDBACK_ADDRESS}?subject=${subject}&body=${encodeURIComponent(body)}`;
}
