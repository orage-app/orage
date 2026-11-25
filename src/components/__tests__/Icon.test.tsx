import fs from 'node:fs';
import path from 'node:path';
import { act, create, ReactTestRenderer } from 'react-test-renderer';
import { G, Path } from 'react-native-svg';
import Icon from '../Icon';
import { glyphs, IconName } from '../icons/glyphs.generated';
import manifest from '../icons/manifest.json';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const ROOT = path.resolve(__dirname, '../../..');
const names = Object.keys(glyphs) as IconName[];

function render(name: IconName) {
  let tree!: ReactTestRenderer;
  act(() => {
    tree = create(<Icon name={name} color="#123456" />);
  });
  return tree;
}

describe('Icon', () => {
  it('draws every glyph as one path, in the given colour', () => {
    for (const name of names) {
      const paths = render(name).root.findAllByType(Path);
      expect(paths).toHaveLength(1);
      expect(paths[0].props.fill).toBe('#123456');
      expect(paths[0].props.d).toBe(glyphs[name].d);
    }
  });

  it('turns a rotated glyph around the canvas centre', () => {
    expect(glyphs.plus.rotate).toBe(45);
    // Svg draws its own inner G: only ours carries a transform.
    const turns = (name: IconName) =>
      render(name)
        .root.findAllByType(G)
        .map((g) => g.props.transform)
        .filter(Boolean);
    const [x, y, side] = glyphs.plus.viewBox.split(' ').map(Number);
    expect(turns('plus')).toEqual([`rotate(45 ${x + side / 2} ${y + side / 2})`]);
    expect(turns('x')).toEqual([]);
  });

  // Guards a stale glyphs.generated.ts: run `npm run icons` after editing the manifest or a source.
  it('matches the manifest and every path of its source SVG', () => {
    const entries = Object.entries(manifest).filter(([key]) => !key.startsWith('_'));
    expect(names).toEqual(entries.map(([key]) => key));
    for (const [name, entry] of entries) {
      const source = Array.isArray(entry) ? entry[0] : entry;
      const svg = fs.readFileSync(path.join(ROOT, 'assets/icons', `${source}.svg`), 'utf8');
      const sourcePaths = [...svg.matchAll(/<path\b[^>]*\bd="([^"]+)"[^>]*>/g)].map((m) => m[1]);
      expect(glyphs[name as IconName].d).toBe(sourcePaths.join(' '));
    }
  });

  // Tester feedback T6: Move used the wind's drawing, so the Season card read as weather. The
  // Season tips' icons each have a drawing no other icon uses (moods reuse weather on purpose).
  it('gives each Season tip icon a drawing of its own', () => {
    const source = (entry: unknown) => (Array.isArray(entry) ? entry[0] : entry);
    const sources = Object.entries(manifest)
      .filter(([key]) => !key.startsWith('_'))
      .map(([key, entry]) => [key, source(entry)] as const);
    for (const tip of ['utensils', 'activity', 'target'] as const) {
      const own = source(manifest[tip]);
      expect(sources.filter(([key, from]) => key !== tip && from === own).map(([key]) => key)).toEqual([]);
    }
  });
});
