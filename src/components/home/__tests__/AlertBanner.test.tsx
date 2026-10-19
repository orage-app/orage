import { useState } from 'react';
import { Text } from 'react-native';
import { act, create, ReactTestRenderer } from 'react-test-renderer';
import AlertBanner, { getBannerLabel } from '../AlertBanner';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

// The sheet stands in as always shown, so a second opening lands on an open sheet.
jest.mock('../../ui', () => {
  const { createElement } = jest.requireActual('react');
  const { View } = jest.requireActual('react-native');
  const SheetModal = ({ sheetRef, children }: { sheetRef: { current: unknown }; children: unknown }) => {
    sheetRef.current = { present: () => {}, dismiss: () => {} };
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
  it('a reminder tapped while the Update sheet is open goes to the storm step', () => {
    let renderer!: ReactTestRenderer;
    act(() => {
      renderer = create(banner());
    });
    expect(renderer.toJSON()).toContain('choose');

    act(() => renderer.update(banner(1)));
    expect(renderer.toJSON()).toContain('storm');

    // A second reminder starts it afresh too.
    act(() => renderer.update(banner(2)));
    expect(renderer.toJSON()).toContain('storm');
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
