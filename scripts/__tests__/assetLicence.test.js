const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const root = path.join(__dirname, '..', '..');
const assets = path.join(root, 'assets');
const licence = fs.readFileSync(path.join(assets, 'LICENSE.md'), 'utf8');

function isIgnored(file) {
  try {
    execFileSync('git', ['check-ignore', '-q', file], { cwd: root });
    return true;
  } catch {
    return false;
  }
}

// Every asset needs its licence written down (F-Droid lists non-free art): new art gets a row in assets/LICENSE.md.
const entries = fs
  .readdirSync(assets, { withFileTypes: true })
  .filter((entry) => entry.name !== 'LICENSE.md' && !isIgnored(path.join('assets', entry.name)))
  .map((entry) => (entry.isDirectory() ? `assets/${entry.name}/` : entry.name));

describe('assets/LICENSE.md', () => {
  // A folder is named alone (`assets/icons/`) or through one of its files (`assets/fonts/Pecita.ttf`).
  it.each(entries)('names %s', (entry) => {
    expect(licence).toContain(entry.endsWith('/') ? `\`${entry}` : `\`${entry}\``);
  });

  it('names no file that is gone', () => {
    const named = [...licence.matchAll(/`([\w-]+\.(?:png|svg|ttf|webp))`/g)].map((match) => match[1]);
    for (const file of named) expect(entries).toContain(file);
  });
});
