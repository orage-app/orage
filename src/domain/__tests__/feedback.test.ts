import { setLanguage } from '../../i18n';
import { FEEDBACK_ADDRESS, feedbackBuildLine, feedbackMailURL, FeedbackBuild } from '../feedback';

const android: FeedbackBuild = { version: '1.0.0', build: '1000001', os: 'android', osVersion: '15', languageName: 'English' };
const iphone: FeedbackBuild = { version: '1.0.0', build: '10000.1', os: 'ios', osVersion: '18.5', languageName: 'Français' };

describe('feedback email', () => {
  afterEach(() => setLanguage('en'));

  it('names the build in one line', () => {
    expect(feedbackBuildLine(android)).toBe('Orage 1.0.0 (1000001) · Android 15 · English');
    expect(feedbackBuildLine(iphone)).toBe('Orage 1.0.0 (10000.1) · iOS 18.5 · Français');
  });

  it('goes to hello@orage.app with the subject and the build line under a space to write in', () => {
    setLanguage('fr');
    const url = feedbackMailURL(iphone);
    expect(url.startsWith(`mailto:${FEEDBACK_ADDRESS}?`)).toBe(true);
    const params = new URLSearchParams(url.slice(url.indexOf('?') + 1));
    expect(params.get('subject')).toBe('Avis sur Orage');
    expect(params.get('body')).toBe('\n\n\nOrage 1.0.0 (10000.1) · iOS 18.5 · Français');
  });

  it('encodes spaces as %20, never +, so every email app reads them', () => {
    const url = feedbackMailURL(android);
    expect(url).toContain('subject=Orage%20feedback');
    expect(url).not.toContain('+');
  });
});
