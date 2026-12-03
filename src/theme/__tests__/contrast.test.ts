import { colors } from '../colors';

// WCAG relative luminance and contrast ratio for #rrggbb colours.
function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const v = parseInt(hex.slice(i, i + 2), 16) / 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

describe('handwriting contrast (testers T8, T10)', () => {
  it.each([
    ['paper', colors.paper],
    ['white', colors.surfaceSolid],
  ])('handInk reads at WCAG AA (4.5:1) on %s', (_name, background) => {
    expect(contrast(colors.handInk, background)).toBeGreaterThanOrEqual(4.5);
  });

  it('the handwriting placeholder stays the same ink, faded', () => {
    const [r, g, b] = [1, 3, 5].map((i) => parseInt(colors.handInk.slice(i, i + 2), 16));
    expect(colors.handInkFaint).toBe(`rgba(${r}, ${g}, ${b}, 0.5)`);
  });
});
