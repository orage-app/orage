// Sampled from mockups/*.png. See design/DESIGN.md for usage rules.

export const palette = {
  ink: '#0f172a', // primary text, active icons
  slate: '#6b7280', // secondary text, card body copy
  mist: '#9ca3af', // tertiary text (phase column, section labels)
  hairline: '#f3f4f6', // dividers, badge fill
  white: '#ffffff',
  sunDot: '#ec8f0a', // "today" marker dot
  grabber: '#989ba2',
} as const;

export const colors = {
  textPrimary: palette.ink,
  textSecondary: palette.slate,
  textTertiary: palette.mist,
  icon: palette.ink,
  iconMuted: '#84817f', // inactive tab icons + labels

  surface: 'rgba(255, 255, 255, 0.92)', // cards, banner, tab bar pill base
  surfaceSolid: palette.white, // active segment, active tab circle
  surfaceTranslucent: 'rgba(255, 255, 255, 0.6)', // segmented-control track, tab bar
  divider: palette.hairline,
  badge: palette.hairline,
  badgeText: palette.slate,
  accent: palette.sunDot,
  grabber: palette.grabber,
  journalButton: 'rgba(255, 255, 255, 0.55)', // sits on the sky, reads as #e0f4fb
  chipGlow: 'rgba(255, 244, 214, 0.9)', // soft warm halo behind mood chips (#fcf1d7)

  // Season: tinted trait chips (energy · focus · mood) and Eat / Move / Plan icon tiles.
  tabUnderline: palette.sunDot, // active section tab
  chipEnergy: '#fbeccd',
  chipFocus: '#efe7e0',
  chipMood: '#e6e8d1',
  tileEat: '#f0f4eb',
  tileEatIcon: '#4d7c0f',
  tileMove: '#ecf0fc',
  tileMoveIcon: '#1d4ed8',
  tilePlan: '#f4effe',
  tilePlanIcon: '#7c3aed',

  // Journal: a lined notebook page with pencil-like strokes.
  paper: '#f8fbfe', // page background
  paperLine: '#eceff2', // ruled lines
  sketch: '#e5e1da', // hand-drawn outlines: sky frame, empty mood circles, skip button
  handInk: '#a69797', // handwriting, mood icons, day arrows
  handInkFaint: 'rgba(166, 151, 151, 0.5)', // handwriting placeholder
  handAccent: '#5f958d', // "Next step" / "Finish journaling" outline + text
  scrim: 'rgba(15, 23, 42, 0.25)', // behind the confirm card
} as const;

// Full-screen background gradients, top -> bottom. Use with expo-linear-gradient.
export const gradients = {
  // Home, spring sky: blue at top, blush in the middle, warm cream, peach at the bottom.
  homeSpring: {
    colors: ['#b6dbf2', '#ddeef8', '#fbf3f2', '#fdf4de', '#f9edd7', '#fce6e3'],
    locations: [0, 0.12, 0.35, 0.55, 0.7, 1],
  },
  // Forecast: near-white fading to lavender-blue.
  forecast: {
    colors: ['#fefdfe', '#fcf8fb', '#f6eff5', '#dae1ec', '#c3d2e6'],
    locations: [0, 0.25, 0.5, 0.75, 1],
  },
} as const;
