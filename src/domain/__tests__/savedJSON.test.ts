import { corruptCopyKey, parseSavedJSON } from '../savedJSON';

describe('parseSavedJSON', () => {
  it('reads a saved value', () => {
    expect(parseSavedJSON('{"periodStartDate":"2026-03-01"}')).toEqual({
      ok: true,
      value: { periodStartDate: '2026-03-01' },
    });
  });

  it('reads nothing saved as missing', () => {
    expect(parseSavedJSON(undefined)).toEqual({ ok: true, value: undefined });
    expect(parseSavedJSON('')).toEqual({ ok: true, value: undefined });
  });

  it('returns not ok on unreadable text instead of throwing', () => {
    expect(parseSavedJSON('{"periodStartDate":"2026-0')).toEqual({ ok: false });
    expect(parseSavedJSON('undefined')).toEqual({ ok: false });
  });
});

describe('corruptCopyKey', () => {
  it('sets the copy aside under its own key', () => {
    expect(corruptCopyKey('history')).toBe('history.corrupt');
  });
});
