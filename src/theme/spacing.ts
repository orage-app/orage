// Mockups are @2x renders of a 402pt-wide screen; all values here are in points.

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20, // screen gutter
  xxl: 24,
  section: 32,
} as const;

export const radii = {
  card: 20,
  sheet: 24,
  pill: 999,
} as const;

export const sizes = {
  screenGutter: 20,
  rowHeight: 52,
  bannerHeight: 36,
  segmentHeight: 26,
  tabBarHeight: 60,
  tabActiveSize: 72, // width of the active tab's white capsule
  journalButton: 56,
  iconSm: 16,
  iconMd: 20,
  iconLg: 24,
  hairline: 1,
  grabber: { width: 80, height: 4 },
} as const;

export const shadows = {
  // Very soft, only on the active tab capsule and the bottom sheet.
  soft: {
    shadowColor: '#0f172a',
    shadowOpacity: 0.06,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 2,
  },
} as const;
