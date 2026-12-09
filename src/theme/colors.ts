// Sampled from mockups/*.png. See design/DESIGN.md for usage rules.

export const palette = {
  ink: '#0f172a', // primary text, active icons
  slate: '#6b7280', // secondary text, card body copy
  mist: '#9ca3af', // tertiary text (phase column, section labels)
  hairline: '#f3f4f6', // dividers, badge fill
  white: '#ffffff',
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
  surfaceTranslucent: 'rgba(255, 255, 255, 0.6)', // month switcher, chips
  tabBar: palette.hairline, // floating tab bar pill, plain so it shows over any content
  divider: palette.hairline,
  badge: palette.hairline,
  badgeText: palette.slate,
  badgeCurrent: '#fbeccd', // warm cream "Current" badge on the ongoing cycle
  grabber: palette.grabber,
  journalButton: 'rgba(255, 255, 255, 0.55)', // sits on the sky, reads as #e0f4fb

  // Forecast: each season's colour. Winter and summer fill whole cards and bands, so they're a
  // shade lighter to keep text and strokes readable; the others only tint a header or a number.
  phaseTint: {
    menstrual: '#e9edf3', // winter: misty grey-blue
    follicular: '#e6efd9', // spring: fresh green
    ovulation: '#fcf1d9', // summer: gold
    luteal: '#f4dfd1', // autumn: amber rose
    late: '#e7e5e8', // between seasons: overcast
  },
  // Journal: a lined notebook page with pencil-like strokes.
  paper: '#f8fbfe', // page background
  paperLine: '#eceff2', // ruled lines
  sketch: '#e5e1da', // hand-drawn outlines: sky frame, empty mood circles, skip button
  // Handwriting ink: at least 4.5:1 on paper and white (WCAG AA; testers T8, T10 found the old
  // #a69797, 2.8:1, hard to read). Same hue, darker. Checked by contrast.test.ts.
  handInk: '#7b7070', // handwriting, mood icons, day arrows
  handInkFaint: 'rgba(123, 112, 112, 0.5)', // handwriting placeholder
  handOnSky: palette.white, // handwriting on a painting: a guest artist's signature on Home's sky (T7)
  // The app's one action colour, navy like the primary buttons (TEST_FINDINGS P3: teal left the theme).
  handAccent: palette.ink, // journal: "Next" / "Save this page" links, filled buttons ("Start journaling")
  scrim: 'rgba(15, 23, 42, 0.25)', // behind the confirm card
  // Typing: the cursor and selection handles in the action navy, the selected text under a light
  // navy wash (Android's default accent was teal, TEST_FINDINGS E23). Spread on every text field.
  textInput: { cursorColor: palette.ink, selectionHandleColor: palette.ink, selectionColor: 'rgba(15, 23, 42, 0.2)' },
  // The journal note's handwriting: cursor and handles in its own ink, not a near-black bar beside
  // grey-brown letters (v1.0.0 A1, user, 2026-12-08). Selected text under a light blue from the
  // icon's family (#D9E3F0), the same as the landing page's selection (orage.app, --og-selection),
  // so the two match (user, 2026-12-09); see-through, so the rules still show.
  handTextInput: {
    // The placeholder's faint ink: a solid bar of the full ink read darker than the thin letters
    // (user, 2026-12-09).
    cursorColor: 'rgba(123, 112, 112, 0.5)',
    selectionHandleColor: '#7b7070',
    selectionColor: 'rgba(120, 155, 205, 0.3)',
  },

  // Bottom sheets, toggles, destructive rows.
  // Opaque: at 96% the Welcome's "Restore from a file" link showed through the restore sheets (TEST_FINDINGS E2).
  sheetTint: '#e8edf5', // "Your cycles" and banner sheets
  toggleOn: palette.ink, // = handAccent
  toggleOff: '#e5e7eb',
  caution: '#a8674e', // muted clay: "Delete my data", form errors (no red, see tone rules)
  pressedOverlay: 'rgba(15, 23, 42, 0.04)',
} as const;

export type Season = 'winter' | 'spring' | 'summer' | 'autumn' | 'between';

// White veil over the sky art so ink text stays readable; stronger on the darker storm skies.
export const skyVeil: Record<Season, string> = {
  winter: 'rgba(255, 255, 255, 0.6)',
  spring: 'rgba(255, 255, 255, 0.28)',
  summer: 'rgba(255, 255, 255, 0.28)',
  autumn: 'rgba(255, 255, 255, 0.35)',
  between: 'rgba(255, 255, 255, 0.4)',
};

// Home and Season: a diagonal white wash over the sky in place of the flat veil, the same in every
// season (the user's Figma, 2026-10-22). As CSS: linear-gradient(243deg, white 0% at a third,
// white 55% from two thirds), so the top right keeps the painting and the title's corner reads.
export const skyWash = {
  angle: 243,
  stops: [
    { offset: 1 / 3, opacity: 0 },
    { offset: 2 / 3, opacity: 0.55 },
  ],
} as const;

// Full-screen background gradients, top -> bottom. Use with expo-linear-gradient.
// Season gradients follow the same structure: cool at the top, warm and pale in the middle,
// soft at the bottom. Only spring comes from a mockup; the others take the palette of their skies.
const seasonGradients = {
  // Spring sky: blue at top, blush in the middle, warm cream, peach at the bottom.
  spring: {
    colors: ['#b6dbf2', '#ddeef8', '#fbf3f2', '#fdf4de', '#f9edd7', '#fce6e3'],
    locations: [0, 0.12, 0.35, 0.55, 0.7, 1],
  },
  // Winter (storm days): grey-blue, misty, a pale warm glow low down.
  winter: {
    colors: ['#a9b9ca', '#cdd7e2', '#eceff3', '#f4efea', '#efe8e6', '#e4e3ea'],
    locations: [0, 0.12, 0.35, 0.55, 0.7, 1],
  },
  // Summer: clear blue into warm gold.
  summer: {
    colors: ['#b3d6ee', '#dcecf5', '#fcf4e4', '#fdecc8', '#fbe3bb', '#f8dcc6'],
    locations: [0, 0.12, 0.35, 0.55, 0.7, 1],
  },
  // Autumn: lilac dusk into amber and rose.
  autumn: {
    colors: ['#c4c3de', '#e0dbea', '#f8ebe6', '#f8e2cf', '#f3d8c6', '#eed0cc'],
    locations: [0, 0.12, 0.35, 0.55, 0.7, 1],
  },
  // Between seasons (storm overdue): soft overcast.
  between: {
    colors: ['#c3ccd6', '#dde2e8', '#f1f0ef', '#f2ede8', '#ebe6e4', '#e2e0e5'],
    locations: [0, 0.12, 0.35, 0.55, 0.7, 1],
  },
} as const;

export const gradients = {
  season: seasonGradients,
  homeSpring: seasonGradients.spring,
  // Forecast: near-white fading to lavender-blue.
  forecast: {
    colors: ['#fefdfe', '#fcf8fb', '#f6eff5', '#dae1ec', '#c3d2e6'],
    locations: [0, 0.25, 0.5, 0.75, 1],
  },
  // Settings: near-white into lavender, like the settings mockup.
  settings: {
    colors: ['#fdfcfd', '#f8f4f8', '#eeedf4', '#dce2ec', '#c9d4e4'],
    locations: [0, 0.25, 0.5, 0.75, 1],
  },
} as const;

// How faded things are: picked or unavailable items, the calendar's neighbouring-month days, a
// pressed hand-drawn button.
export const opacities = {
  dimmed: 0.35, // a mood already placed, a switch or stepper that can't move
  disabled: 0.4, // a disabled button, a sky card already picked
  outsideMonth: 0.45, // the storm calendar's days from the months either side
  pressed: 0.6,
} as const;
