import { sizes } from '../theme';

// Distance from the screen's bottom edge to the floating tab bar. With 3-button navigation the
// safe area already holds the whole button strip, so the bar sits just above it; with gesture
// navigation or none, it keeps at least `tabBarMinBottom` from the edge.
export function getTabBarBottom(safeAreaBottom: number) {
  return Math.max(safeAreaBottom + sizes.tabBarSafeAreaGap, sizes.tabBarMinBottom);
}
