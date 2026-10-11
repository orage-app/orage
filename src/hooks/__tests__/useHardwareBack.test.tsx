import { act, create, ReactTestRenderer } from 'react-test-renderer';
import { BackHandler } from 'react-native';
import { useHardwareBack } from '../useHardwareBack';

// React's act() environment flag, so updates flush without warnings.
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

function Probe({ enabled, onBack }: { enabled: boolean; onBack: () => void }) {
  useHardwareBack(enabled, onBack);
  return null;
}

describe('useHardwareBack', () => {
  type Handler = Parameters<typeof BackHandler.addEventListener>[1];
  const handlers: Handler[] = [];
  const press = (handler: Handler) => handler({} as Parameters<Handler>[0]);
  const remove = jest.fn();
  let addListener: jest.SpyInstance;

  beforeEach(() => {
    handlers.length = 0;
    remove.mockClear();
    addListener = jest.spyOn(BackHandler, 'addEventListener').mockImplementation((_event, handler) => {
      handlers.push(handler);
      return { remove };
    });
  });
  afterEach(() => addListener.mockRestore());

  it('runs onBack and consumes the press while enabled', () => {
    const onBack = jest.fn();
    act(() => {
      create(<Probe enabled onBack={onBack} />);
    });
    expect(handlers).toHaveLength(1);
    expect(press(handlers[0])).toBe(true);
    expect(onBack).toHaveBeenCalledTimes(1);
  });

  it('listens only while enabled, and stops when disabled', () => {
    const onBack = jest.fn();
    let renderer!: ReactTestRenderer;
    act(() => {
      renderer = create(<Probe enabled={false} onBack={onBack} />);
    });
    expect(handlers).toHaveLength(0);

    act(() => renderer.update(<Probe enabled onBack={onBack} />));
    expect(handlers).toHaveLength(1);

    act(() => renderer.update(<Probe enabled={false} onBack={onBack} />));
    expect(remove).toHaveBeenCalledTimes(1);
  });

  it('calls the latest onBack without re-subscribing', () => {
    const first = jest.fn();
    const second = jest.fn();
    let renderer!: ReactTestRenderer;
    act(() => {
      renderer = create(<Probe enabled onBack={first} />);
    });
    act(() => renderer.update(<Probe enabled onBack={second} />));
    press(handlers[0]);
    expect(first).not.toHaveBeenCalled();
    expect(second).toHaveBeenCalledTimes(1);
    expect(handlers).toHaveLength(1);
  });
});
