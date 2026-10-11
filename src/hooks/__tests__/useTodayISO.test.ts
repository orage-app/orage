import { AppState } from 'react-native';

describe('todayStore', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    jest.resetModules();
  });
  afterEach(() => jest.useRealTimers());

  // Loaded after the clock is set, like the app at launch.
  function load() {
    return (require('../useTodayISO') as typeof import('../useTodayISO')).todayStore;
  }

  it('turns the page at local midnight while the app stays open', () => {
    jest.setSystemTime(new Date(2026, 9, 11, 23, 59, 0));
    const store = load();
    const listener = jest.fn();
    const unsubscribe = store.subscribe(listener);
    expect(store.getSnapshot()).toBe('2026-10-11');

    jest.advanceTimersByTime(62 * 1000);
    expect(store.getSnapshot()).toBe('2026-10-12');
    expect(listener).toHaveBeenCalledTimes(1);

    // And again the next night.
    jest.advanceTimersByTime(24 * 60 * 60 * 1000);
    expect(store.getSnapshot()).toBe('2026-10-13');
    unsubscribe();
  });

  it('re-reads today when the app comes back to the front', () => {
    jest.setSystemTime(new Date(2026, 9, 11, 22, 0, 0));
    const addListener = jest.spyOn(AppState, 'addEventListener');
    const store = load();
    const unsubscribe = store.subscribe(() => {});
    const onChange = addListener.mock.calls[0][1] as (state: string) => void;

    // The clock moved on while asleep (timers don't run in the background).
    jest.setSystemTime(new Date(2026, 9, 12, 8, 0, 0));
    onChange('active');
    expect(store.getSnapshot()).toBe('2026-10-12');
    unsubscribe();
    addListener.mockRestore();
  });

  it('stops its timer once nothing listens', () => {
    jest.setSystemTime(new Date(2026, 9, 11, 23, 59, 0));
    const store = load();
    const unsubscribe = store.subscribe(() => {});
    unsubscribe();
    expect(jest.getTimerCount()).toBe(0);
  });
});
