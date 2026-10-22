import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { isExportFileName, OrageExport } from '../domain/settings';
import { t } from '../i18n';

// Writes the export to a .json file in the cache and opens the system share sheet. The file stays
// until the next export, the next launch or Delete my data (removeExportFiles): the app it was
// shared to may still be reading it after the share sheet closes (e.g. an upload).
export async function shareExport(data: OrageExport, fileName: string): Promise<void> {
  removeExportFiles();
  const file = new File(Paths.cache, fileName);
  file.create({ overwrite: true });
  file.write(JSON.stringify(data, null, 2));
  await Sharing.shareAsync(file.uri, {
    mimeType: 'application/json',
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
