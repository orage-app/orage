import fs from 'fs';
import path from 'path';
import { StyleSheet, Text } from 'react-native';
import { act, create, ReactTestRenderer } from 'react-test-renderer';
import { FadeInView } from '../Reveal';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

function opacityOf(renderer: ReactTestRenderer) {
  const view = renderer.root.findAll((node) => typeof node.type === 'string')[0];
  return StyleSheet.flatten(view.props.style)?.opacity;
}

describe('FadeInView', () => {
  it('starts hidden and fades in when played', () => {
    let renderer!: ReactTestRenderer;
    act(() => {
      renderer = create(
        <FadeInView>
          <Text>page</Text>
        </FadeInView>
      );
    });
    expect(opacityOf(renderer)).toBe(0);
  });

  it('shows at once when not played', () => {
    let renderer!: ReactTestRenderer;
    act(() => {
      renderer = create(
        <FadeInView play={false}>
          <Text>page</Text>
        </FadeInView>
      );
    });
    expect(opacityOf(renderer)).toBe(1);
  });
});

// AGENTS rule: `entering` layout animations drift inside a ScrollView on phones; use Reveal / FadeInView.
describe('no entering animations', () => {
  it('none in src', () => {
    const offenders: string[] = [];
    const walk = (dir: string) => {
      for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) {
          if (entry.name !== '__tests__') walk(full);
        }
        else if (/\.tsx$/.test(entry.name) && /\bentering=/.test(fs.readFileSync(full, 'utf8'))) offenders.push(full);
      }
    };
    walk(path.join(__dirname, '../../..'));
    expect(offenders).toEqual([]);
  });
});
