const mockPickFileAsync = jest.fn();
jest.mock('expo-file-system', () => ({ File: { pickFileAsync: (...args: unknown[]) => mockPickFileAsync(...args) } }));

import { pickBackupFile } from '../importData';

describe('pickBackupFile', () => {
  it('reads the picked file’s text', async () => {
    mockPickFileAsync.mockResolvedValue({ canceled: false, result: { text: () => Promise.resolve('{"app":"orage"}') } });
    await expect(pickBackupFile()).resolves.toBe('{"app":"orage"}');
    expect(mockPickFileAsync).toHaveBeenCalledWith({ mimeTypes: expect.arrayContaining(['application/json']) });
  });

  it('is null when nothing was picked', async () => {
    mockPickFileAsync.mockResolvedValue({ canceled: true, result: null });
    await expect(pickBackupFile()).resolves.toBeNull();
  });
});
