import fs from 'fs';
import path from 'path';
import { AppState, StyleSheet, Text } from 'react-native';
import { useSharedValue } from 'react-native-reanimated';
import { act, create, ReactTestRenderer } from 'react-test-renderer';
import Reveal, { FadeInView, useFinishOnResume } from '../Reveal';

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

// The app left just as Home appeared came back to an empty Home on Android: its fades stayed at
// their first frame. Coming back to the front finishes any fade still short of its end.
describe('fades finish when the app comes back', () => {
  let handlers: ((state: string) => void)[];
  let removed: number;
  let addListener: jest.SpyInstance;
  const appStateChange = (state: string) => act(() => handlers.forEach((handler) => handler(state)));
  beforeEach(() => {
    handlers = [];
    removed = 0;
    addListener = jest.spyOn(AppState, 'addEventListener').mockImplementation((_, handler) => {
      handlers.push(handler as (state: string) => void);
      return { remove: () => removed++ } as ReturnType<typeof AppState.addEventListener>;
    });
  });
  afterEach(() => addListener.mockRestore());

  function Probe({ start, onFinish, values }: { start: number; onFinish?: () => void; values: number[] }) {
    const progress = useSharedValue(start);
    useFinishOnResume(progress, () => {
      values.push(progress.value);
      onFinish?.();
    });
    return null;
  }

  it('jumps a fade short of its end to the end, once, when the app is back in front', () => {
    const values: number[] = [];
    const onFinish = jest.fn();
    let renderer!: ReactTestRenderer;
    act(() => {
      renderer = create(<Probe start={0} onFinish={onFinish} values={values} />);
    });
    appStateChange('background');
    expect(onFinish).not.toHaveBeenCalled();
    appStateChange('active');
    appStateChange('active');
    expect(onFinish).toHaveBeenCalledTimes(1);
    expect(values).toEqual([1]);
    act(() => renderer.unmount());
    expect(removed).toBe(1);
  });

  it('leaves a finished fade alone', () => {
    const onFinish = jest.fn();
    act(() => {
      create(<Probe start={1} onFinish={onFinish} values={[]} />);
    });
    appStateChange('active');
    expect(onFinish).not.toHaveBeenCalled();
  });

  it('guards every fade that starts hidden (Reveal, FadeInView)', () => {
    act(() => {
      create(
        <>
          <Reveal index={0}>
            <Text>block</Text>
          </Reveal>
          <FadeInView>
            <Text>page</Text>
          </FadeInView>
        </>
      );
    });
    expect(handlers).toHaveLength(2);
  });

  it('the sky and the journal polaroid use the guard too', () => {
    for (const file of ['../SkyHeader.tsx', '../../journal/SkyPolaroid.tsx']) {
      expect(fs.readFileSync(path.join(__dirname, file), 'utf8')).toMatch(/useFinishOnResume\(/);
    }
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
