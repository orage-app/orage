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
  sketch: 14, // hand-drawn frame and sky cards
  field: 12, // the storm screen's Started / Ended fields
  polaroid: 6,
} as const;

export const sizes = {
  screenGutter: 20,
  rowHeight: 52,
  buttonCompact: 40, // a button inside a card (the reminder offers), under the usual 52
  bannerHeight: 36,
  segmentHeight: 26,
  tabBarHeight: 60,
  tabActiveSize: 72, // width of the active tab's white capsule
  journalButton: 56,
  journalFooterRow: 45, // the journal's Close button: handButton line 26 + padding 2×8 + stroke 2×1.5
  iconSm: 16,
  iconMd: 20,
  iconLg: 24,
  hairline: 1,
  grabber: { width: 80, height: 4 },
  // Season
  iconTile: 40, // tinted square behind the Eat / Move / Plan icons
  chipHeight: 32,
  badgeHeight: 22, // a badge: its label's line (18) and 2 above and below
  // Journal
  paperLineGap: 40, // distance between ruled lines
  scallop: 8.5, // radius of the notches cut into the journal page's top edge
  scallopDepth: 11, // how far a notch reaches down into the page
  scallopGap: 8, // flat stretch of paper between two notches
  sketchStroke: 1.5,
  skyFrame: 165, // empty "Place your sky here" frame
  polaroid: 186, // width of the chosen-sky polaroid
  moodSlot: 60, // empty circle a mood goes into
  moodBubble: 56, // white bubble holding a mood icon
  moodGlyph: 32, // the drawing in a bubble; 26 read too small (tester note 15, 2026-12-05)
  // Shell
  skyHeaderHeight: 340, // sky art band behind Home / Season headers
  skyHeaderHeightShort: 260, // Season: fades out above its section text so it stays readable on dark skies
  skyFadeHeight: 140, // bottom part of the band that fades into the gradient
  tabBarWidth: 320,
  tabLabelGap: 2, // between a tab's icon and its label
  tabBarSafeAreaGap: 4, // gap between the floating tab bar and the bottom safe area (3-button nav strip)
  tabBarMinBottom: 16, // least distance from the tab bar to the screen's bottom edge
  screenBottomPadding: 110, // keeps content clear of the floating tab bar
  markerDot: 8, // the journal button's dot: today's page is still blank
  stepDot: 6, // onboarding's progress dots
  segmentPadding: 3,
  monthSwitcherHeight: 40,
  calendarDay: 36, // day circle in the storm date calendar
  forecastFeedHeader: 40, // pinned phase header above each group in the Forecast list
  forecastCalendarDay: 52, // day cell in the Forecast calendar: number over a weather icon
  passedRowHeight: 58,
  forecastDateColumn: 80, // "Wed 23" in the Forecast rows, and the gap before the icon
  wordmarkHeight: 36,
  toggle: { width: 50, height: 30 },
} as const;

export const shadows = {
  // CSS box-shadow on every platform (the old shadow* props are deprecated on web; elevation
  // only took a depth). The blur is twice the old iOS shadowRadius, which draws about the same.
  // Very soft: the active tab capsule, the segmented control's thumb, Forecast's Today pill, the bottom sheet.
  soft: { boxShadow: '0px 4px 24px rgba(15, 23, 42, 0.06)' },
  // Polaroid and mood bubbles lifting off the journal page.
  paper: { boxShadow: '0px 2px 16px rgba(15, 23, 42, 0.08)' },
  // The floating tab bar, so it stands out on the pale skies and gradients.
  bar: { boxShadow: '0px 8px 32px rgba(15, 23, 42, 0.18)' },
} as const;
