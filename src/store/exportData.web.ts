import { OrageExport } from '../domain/settings';

// Web has no share sheet for local files: download the .json instead.
export async function shareExport(data: OrageExport, fileName: string): Promise<void> {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  link.click();
  URL.revokeObjectURL(url);
}

// Web downloads the file straight away: nothing is left behind to remove.
export function removeExportFiles(): void {}
