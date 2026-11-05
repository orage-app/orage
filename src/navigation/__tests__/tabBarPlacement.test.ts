import { getTabBarBottom } from '../tabBarPlacement';

describe('getTabBarBottom', () => {
  it('sits just above a 3-button navigation strip', () => {
    expect(getTabBarBottom(48)).toBe(52);
  });

  it('keeps clear of the gesture navigation line', () => {
    expect(getTabBarBottom(24)).toBe(28);
    expect(getTabBarBottom(16)).toBe(20);
  });

  it('keeps 16 from the edge with no safe area (web)', () => {
    expect(getTabBarBottom(0)).toBe(16);
  });
});
