const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const root = path.join(__dirname, '..', '..');

// Every path the build scripts read, written as path.join(ROOT, '…').
function scriptPaths() {
  const found = [];
  for (const name of fs.readdirSync(path.join(root, 'scripts'))) {
    if (!name.endsWith('.mjs')) continue;
    const text = fs.readFileSync(path.join(root, 'scripts', name), 'utf8');
    for (const match of text.matchAll(/path\.join\(ROOT, '([^']+)'\)/g)) found.push({ script: name, file: match[1] });
  }
  return found;
}

function isIgnored(file) {
  try {
    execFileSync('git', ['check-ignore', '-q', file], { cwd: root });
    return true;
  } catch {
    return false;
  }
}

describe('build script sources', () => {
  it('finds the app icon source', () => {
    expect(scriptPaths()).toContainEqual({ script: 'build-app-icon.mjs', file: 'assets/brand/orage-icon.svg' });
  });

  // A public clone has no gitignored folder (mockups/, design/, docs/): the scripts must run from it.
  it.each(scriptPaths())('$script reads $file from the repo', ({ file }) => {
    expect(fs.existsSync(path.join(root, file))).toBe(true);
    expect(isIgnored(file)).toBe(false);
  });
});
