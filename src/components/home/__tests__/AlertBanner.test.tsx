import { useState } from 'react';
import { Text } from 'react-native';
import { act, create, ReactTestRenderer } from 'react-test-renderer';
import AlertBanner, { getBannerLabel } from '../AlertBanner';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

// The sheet records its calls; the test ends a dismissal by calling its onDismiss.
const mockSheet = { calls: [] as string[], onDismiss: undefined as undefined | (() => void) };
jest.mock('../../ui', () => {
  const { createElement } = jest.requireActual('react');
  const { View } = jest.requireActual('react-native');
  const SheetModal = ({
    sheetRef,
    children,
    onDismiss,
  }: {
    sheetRef: { current: unknown };
    children: unknown;
    onDismiss?: () => void;
  }) => {
    sheetRef.current = { present: () => mockSheet.calls.push('present'), dismiss: () => mockSheet.calls.push('dismiss') };
    mockSheet.onDismiss = onDismiss;
    return children;
  };
  const PressableScale = ({ children }: { children: unknown }) => createElement(View, null, children);
  return { SheetModal, PressableScale };
});
jest.mock('../../Icon', () => () => null);

// Like StormSheet: picks its step once, when it mounts.
function Content({ fromSignal }: { fromSignal: boolean }) {
  const [step] = useState(fromSignal ? 'storm' : 'choose');
  return <>{step}</>;
}

function banner(openSignal?: number) {
  return (
    <AlertBanner
      icon="cloud"
      message="How is the weather today?"
      openSignal={openSignal}
      renderSheet={(_close, fromSignal) => <Content fromSignal={fromSignal} />}
    />
  );
}

describe('AlertBanner', () => {
  beforeEach(() => {
    mockSheet.calls = [];
  });

  it('a reminder tapped from plain Home opens the storm step at once', () => {
    let renderer!: ReactTestRenderer;
    act(() => {
      renderer = create(banner());
    });
    act(() => renderer.update(banner(1)));
    expect(mockSheet.calls).toEqual(['present']);
    expect(renderer.toJSON()).toContain('storm');
  });

  it('a reminder tapped while the Update sheet is open opens it again once it is gone (E16)', () => {
    let renderer!: ReactTestRenderer;
    act(() => {
      renderer = create(banner());
    });
    act(() => renderer.root.findByProps({ accessibilityRole: 'button' }).props.onPress());
    expect(renderer.toJSON()).toContain('choose');
    mockSheet.calls = [];

    // The reminder closes the sheet (openReminder); presenting it while it closes lost to the close.
    act(() => renderer.update(banner(1)));
    expect(mockSheet.calls).toEqual(['dismiss']);

    act(() => mockSheet.onDismiss?.());
    expect(mockSheet.calls).toEqual(['dismiss', 'present']);
    expect(renderer.toJSON()).toContain('storm');

    // A second reminder over the sheet the first one opened starts it afresh too.
    mockSheet.calls = [];
    act(() => renderer.update(banner(2)));
    act(() => mockSheet.onDismiss?.());
    expect(mockSheet.calls).toEqual(['dismiss', 'present']);
    expect(renderer.toJSON()).toContain('storm');

    // Closed for good afterwards: nothing more opens on its own.
    mockSheet.calls = [];
    act(() => mockSheet.onDismiss?.());
    expect(mockSheet.calls).toEqual([]);
  });

  it('shows only the message, then Update (no second line, TEST_FINDINGS P4)', () => {
    let renderer!: ReactTestRenderer;
    act(() => {
      renderer = create(<AlertBanner icon="cloud-lightning" message="Storm around Sunday." renderSheet={() => null} />);
    });
    const texts = renderer.root.findAllByType(Text).map((t) => t.props.children);
    expect(texts).toEqual(['Storm around Sunday.', 'Update']);
  });
});

describe('getBannerLabel', () => {
  it('closes the message with one full stop, never two', () => {
    expect(getBannerLabel('A longer storm than usual.')).toBe('A longer storm than usual. Update');
    expect(getBannerLabel('How is the weather today?')).toBe('How is the weather today? Update');
    expect(getBannerLabel('Storm around Sunday')).toBe('Storm around Sunday. Update');
  });
});
