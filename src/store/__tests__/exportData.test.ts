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
  return { File, Paths: { cache }, __files: files };
});
jest.mock('expo-sharing', () => ({ shareAsync: jest.fn(() => Promise.resolve()) }));

import { removeExportFiles, shareExport } from '../exportData';
import { DEFAULT_REMINDER_PREFS, NO_REMINDERS_OFFERED } from '../../domain/reminders';
import { buildExport } from '../../domain/settings';

const files: Map<string, string> = jest.requireMock('expo-file-system').__files;
const prefs = { reminders: DEFAULT_REMINDER_PREFS, remindersOffered: NO_REMINDERS_OFFERED, forecastView: 'list' as const };
const data = buildExport(
  { settings: null, currentCycle: null, history: [], logsByDate: {}, lightRainDays: [], prefs },
  '2026-10-11T08:00:00.000Z'
);

describe('export files', () => {
  beforeEach(() => files.clear());

  it('keeps only the newest export in the cache', async () => {
    await shareExport(data, 'orage-export-2026-10-10.json');
    await shareExport(data, 'orage-export-2026-10-11.json');
    expect([...files.keys()]).toEqual(['orage-export-2026-10-11.json']);
  });

  it('removes every export, and nothing else', async () => {
    files.set('other.json', '{}');
    await shareExport(data, 'orage-export-2026-10-11.json');
    removeExportFiles();
    expect([...files.keys()]).toEqual(['other.json']);
  });
});
