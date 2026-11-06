import { Directory, File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { Platform } from 'react-native';
import { isExportFileName, OrageExport } from '../domain/settings';
import { t } from '../i18n';

// What an export did: saved in a folder the person picked (Android), not saved (the picker was
// closed), or handed to the share sheet (iPhone, whose first choice is "Save to Files").
export type ExportOutcome = 'saved' | 'cancelled' | 'shared';

const JSON_TYPE = 'application/json';

// Android's share sheet often has no "save on this phone", so Android saves the file in a folder
// picked in the system picker (Downloads, Documents, Drive…; no storage permission needed).
export async function writeExport(data: OrageExport, fileName: string): Promise<ExportOutcome> {
  if (Platform.OS === 'android') return saveExport(data, fileName);
  await shareExport(data, fileName);
  return 'shared';
}

async function saveExport(data: OrageExport, fileName: string): Promise<ExportOutcome> {
  let folder: Directory;
  try {
    folder = await Directory.pickDirectoryAsync();
  } catch (error) {
    if ((error as { code?: string }).code === 'ERR_PICKER_CANCELLED') return 'cancelled';
    throw error;
  }
  // The picker's folder takes a new file; a name already there gets " (1)" from Android.
  folder.createFile(fileName, JSON_TYPE).write(JSON.stringify(data, null, 2));
  return 'saved';
}

// Writes the export to a .json file in the cache and opens the system share sheet. The file stays
// until the next export, the next launch or Delete my data (removeExportFiles): the app it was
// shared to may still be reading it after the share sheet closes (e.g. an upload).
async function shareExport(data: OrageExport, fileName: string): Promise<void> {
  removeExportFiles();
  const file = new File(Paths.cache, fileName);
  file.create({ overwrite: true });
  file.write(JSON.stringify(data, null, 2));
  await Sharing.shareAsync(file.uri, {
    mimeType: JSON_TYPE,
    UTI: 'public.json',
    dialogTitle: t('backup.shareTitle'),
  });
}

// Removes every export file left in the cache (they hold the whole history, notes included).
export function removeExportFiles(): void {
  try {
    for (const entry of Paths.cache.list()) {
      if (entry instanceof File && isExportFileName(entry.name)) entry.delete();
    }
  } catch {
    // The cache can't be listed (e.g. on web): nothing was written there.
  }
}
