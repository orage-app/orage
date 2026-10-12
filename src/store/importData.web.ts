// Web has no system file picker: a hidden file input instead. A closed picker never settles on
// some browsers, which leaves the row as it was.
export function pickBackupFile(): Promise<string | null> {
  return new Promise((resolve, reject) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'application/json,.json';
    input.onchange = () => {
      const file = input.files?.[0];
      if (!file) resolve(null);
      else file.text().then(resolve, reject);
    };
    input.click();
  });
}
