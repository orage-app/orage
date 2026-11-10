// A small in-memory cache folder standing in for expo-file-system.
jest.mock('expo-file-system', () => {
  const files = new Map<string, string>();
  class File {
    name: string;
    constructor(_dir: unknown, name: string) {
      this.name = name;
    }
    get uri() {
      return `file:///cache/${this.name}`;
    }
    create() {
      files.set(this.name, '');
    }
    write(content: string) {
      files.set(this.name, content);
    }
    delete() {
      files.delete(this.name);
    }
  }
  const cache = { list: () => [...files.keys()].map((name) => new File(cache, name)) };
  // A folder picked in Android's picker (Downloads…); its files are kept apart from the cache.
  const saved = new Map<string, string>();
  const picked = { createFile: (name: string) => ({ write: (content: string) => saved.set(name, content) }) };
  const Directory = { pickDirectoryAsync: jest.fn(() => Promise.resolve(picked)) };
  return { File, Directory, Paths: { cache }, __files: files, __saved: saved };
});
jest.mock('expo-sharing', () => ({ shareAsync: jest.fn(() => Promise.resolve()) }));

import { Platform } from 'react-native';
import * as Sharing from 'expo-sharing';
import { Directory } from 'expo-file-system';
import { removeExportFiles, writeExport } from '../exportData';
import { DEFAULT_REMINDER_PREFS, NO_REMINDERS_OFFERED } from '../../domain/reminders';
import { buildExport } from '../../domain/settings';

const files: Map<string, string> = jest.requireMock('expo-file-system').__files;
const saved: Map<string, string> = jest.requireMock('expo-file-system').__saved;

let os = 'ios';
Object.defineProperty(Platform, 'OS', { get: () => os });
const prefs = { reminders: DEFAULT_REMINDER_PREFS, remindersOffered: NO_REMINDERS_OFFERED, forecastView: 'list' as const };
const data = buildExport(
  {
    settings: { averageCycleLength: 28, averagePeriodLength: 5 },
    currentCycle: { periodStartDate: '2026-10-01' },
    history: [],
    logsByDate: {},
    lightRainDays: [],
    prefs,
  },
  '2026-10-11T08:00:00.000Z'
);

describe('export files', () => {
  beforeEach(() => {
    files.clear();
    saved.clear();
    os = 'ios';
    jest.clearAllMocks();
  });

  it('keeps only the newest export in the cache', async () => {
    await writeExport(data, 'orage-export-2026-10-10.json');
    await writeExport(data, 'orage-export-2026-10-11.json');
    expect([...files.keys()]).toEqual(['orage-export-2026-10-11.json']);
  });

  it('removes every export, and nothing else', async () => {
    files.set('other.json', '{}');
    await writeExport(data, 'orage-export-2026-10-11.json');
    removeExportFiles();
    expect([...files.keys()]).toEqual(['other.json']);
  });

  it('shares the file on iPhone', async () => {
    expect(await writeExport(data, 'orage-export-2026-10-11.json')).toBe('shared');
    expect(Sharing.shareAsync).toHaveBeenCalledWith('file:///cache/orage-export-2026-10-11.json', expect.anything());
  });

  it('saves the file in the picked folder on Android, with no share sheet and nothing in the cache', async () => {
    os = 'android';
    expect(await writeExport(data, 'orage-export-2026-10-11.json')).toBe('saved');
    expect(JSON.parse(saved.get('orage-export-2026-10-11.json')!)).toEqual(data);
    expect(Sharing.shareAsync).not.toHaveBeenCalled();
    expect(files.size).toBe(0);
  });

  it('saves nothing when the folder picker is closed', async () => {
    os = 'android';
    jest.mocked(Directory.pickDirectoryAsync).mockRejectedValueOnce(Object.assign(new Error('cancelled'), { code: 'ERR_PICKER_CANCELLED' }));
    expect(await writeExport(data, 'orage-export-2026-10-11.json')).toBe('cancelled');
    expect(saved.size).toBe(0);
  });

  it('fails on any other picker error', async () => {
    os = 'android';
    jest.mocked(Directory.pickDirectoryAsync).mockRejectedValueOnce(new Error('no picker'));
    await expect(writeExport(data, 'orage-export-2026-10-11.json')).rejects.toThrow('no picker');
  });
});
