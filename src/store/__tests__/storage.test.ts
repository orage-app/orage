jest.mock('react-native-mmkv', () => {
  const { createMockMMKV } = jest.requireActual('react-native-mmkv/lib/createMMKV/createMockMMKV');
  return { createMMKV: () => createMockMMKV() };
});

import { getJSON, removeAllKeys, setJSON, storage } from '../storage';

describe('getJSON', () => {
  beforeEach(() => storage.clearAll());

  it('reads back what setJSON saved', () => {
    setJSON('history', [{ periodStartDate: '2026-03-01' }]);
    expect(getJSON('history')).toEqual([{ periodStartDate: '2026-03-01' }]);
  });

  it('sets an unreadable value aside and reads it as missing, without throwing', () => {
    storage.set('history', '[{"periodStartDate":"2026-0');
    expect(getJSON('history')).toBeUndefined();
    expect(storage.getString('history.corrupt')).toBe('[{"periodStartDate":"2026-0');
    expect(storage.contains('history')).toBe(false);
  });
});

describe('removeAllKeys', () => {
  it('also removes set-aside copies', () => {
    storage.set('history', '{');
    getJSON('history');
    removeAllKeys();
    expect(storage.getAllKeys()).toEqual([]);
  });
});
