import { readdirSync, readFileSync } from 'fs';
import { join } from 'path';

// A `.web.ts` file replaces its native twin on web, so it must export every name the twin does
// (a missing one is undefined at runtime: the web app crashed at launch on removeExportFiles).
const ROOT = join(__dirname, '..', '..');

function exportedNames(path: string): string[] {
  const source = readFileSync(path, 'utf8');
  const names = [...source.matchAll(/^export (?:async )?(?:function|const|let|class|type|interface) (\w+)/gm)].map((m) => m[1]);
  return names.sort();
}

function webFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return entry.name === '__tests__' ? [] : webFiles(path);
    return /\.web\.tsx?$/.test(entry.name) ? [path] : [];
  });
}

describe('web twins', () => {
  const files = webFiles(ROOT);

  it('finds the web files', () => {
    expect(files.length).toBeGreaterThan(0);
  });

  it.each(files.map((path) => [path.slice(ROOT.length + 1), path]))('%s exports what its native file does', (_, path) => {
    const native = path.replace(/\.web\.(tsx?)$/, '.$1');
    expect(exportedNames(path)).toEqual(exportedNames(native));
  });
});
