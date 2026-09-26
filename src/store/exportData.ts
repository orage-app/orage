import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { OrageExport } from '../domain/settings';

// Writes the export to a .json file in the cache and opens the system share sheet.
export async function shareExport(data: OrageExport, fileName: string): Promise<void> {
  const file = new File(Paths.cache, fileName);
  file.create({ overwrite: true });
  file.write(JSON.stringify(data, null, 2));
  await Sharing.shareAsync(file.uri, {
    mimeType: 'application/json',
    UTI: 'public.json',
    dialogTitle: 'Export your Orage data',
  });
}
