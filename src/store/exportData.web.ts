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
  URL.revokeObjectURL(url);
  return 'shared';
}

// Web downloads the file straight away: nothing is left behind to remove.
export function removeExportFiles(): void {}
