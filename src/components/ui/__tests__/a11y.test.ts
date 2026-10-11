import { AccessibilityActionEvent } from 'react-native';
import { activateProps } from '../a11y';

const action = (actionName: string) => ({ nativeEvent: { actionName } }) as AccessibilityActionEvent;

describe('activateProps', () => {
  it('offers screen readers the activate action and runs it', () => {
    const onActivate = jest.fn();
    const props = activateProps(onActivate);
    expect(props.accessibilityActions).toEqual([{ name: 'activate' }]);
    props.onAccessibilityAction(action('activate'));
    expect(onActivate).toHaveBeenCalledTimes(1);
  });

  it('ignores other actions', () => {
    const onActivate = jest.fn();
    activateProps(onActivate).onAccessibilityAction(action('longpress'));
    expect(onActivate).not.toHaveBeenCalled();
  });
});
