import type { ReactElement } from 'react';
import { act, create, ReactTestRenderer } from 'react-test-renderer';

// Test renderers left mounted keep running after their test file ends: the sky's crossfade calls
// back and re-renders once the Jest environment is torn down, and Jest then sets exit code 1
// although every test passed (only seen when Jest runs in band, as on a 2-core CI runner). Tests
// that draw animated screens create them through `createMounted` and call `unmountAll` after each
// test.
const mounted = new Set<ReactTestRenderer>();

export function createMounted(element: ReactElement): ReactTestRenderer {
  const renderer = create(element);
  mounted.add(renderer);
  return renderer;
}

export function unmountAll(): void {
  act(() => {
    mounted.forEach((renderer) => renderer.unmount());
  });
  mounted.clear();
}
