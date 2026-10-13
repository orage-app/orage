const fs = require('fs');
const path = require('path');
const pkg = require('../../package.json');

const root = path.join(__dirname, '..', '..');

// The F-Droid recipe and the README build steps pin Node from .nvmrc; package.json's engines must agree.
describe('pinned Node', () => {
  it('.nvmrc and engines name the same major version', () => {
    const nvmrc = fs.readFileSync(path.join(root, '.nvmrc'), 'utf8').trim();
    expect(nvmrc).toMatch(/^\d+$/);
    expect(pkg.engines.node).toBe(`>=${nvmrc} <${Number(nvmrc) + 1}`);
  });

  it('the Node running the tests is that version', () => {
    const nvmrc = fs.readFileSync(path.join(root, '.nvmrc'), 'utf8').trim();
    expect(process.versions.node.split('.')[0]).toBe(nvmrc);
  });
});
