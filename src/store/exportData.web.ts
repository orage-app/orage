import { OrageExport } from '../domain/settings';

// Same outcomes as the phones' (exportData.ts); web only ever downloads.
export type ExportOutcome = 'saved' | 'cancelled' | 'shared';

// Web has no share sheet for local files: download the .json instead.
export async function writeExport(data: OrageExport, fileName: string): Promise<ExportOutcome> {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  link.click();
  // Revoking at once can abort the download in Safari and Firefox (pain test MIN-9); the next
  // task's tick is late enough for them to have taken the blob.
  setTimeout(() => URL.revokeObjectURL(url), 0);
  return 'shared';
}

// Web downloads the file straight away: nothing is left behind to remove.
export function removeExportFiles(): void {}
