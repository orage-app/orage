import { File } from 'expo-file-system';

// Phones don't all label a .json file the same way (some file apps call it plain bytes), so the
// picker offers those too; the file is checked anyway before anything is restored (readBackup).
const BACKUP_TYPES = ['application/json', 'text/plain', 'application/octet-stream'];

// The system file picker; the picked file's text, or null when nothing was picked.
export async function pickBackupFile(): Promise<string | null> {
  const picked = await File.pickFileAsync({ mimeTypes: BACKUP_TYPES });
  if (picked.canceled) return null;
  return picked.result.text();
}
