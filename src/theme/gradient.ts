// Color of a vertical gradient at a fraction t (0 = top, 1 = bottom), used to fade art into it.
export interface Gradient {
  colors: readonly string[];
  locations: readonly number[];
}

function toRgb(hex: string): [number, number, number] {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

export function gradientColorAt({ colors, locations }: Gradient, t: number): string {
  const clamped = Math.min(Math.max(t, 0), 1);
  let i = 0;
  while (i < locations.length - 2 && clamped > locations[i + 1]) i++;
  const span = locations[i + 1] - locations[i] || 1;
  const k = Math.min(Math.max((clamped - locations[i]) / span, 0), 1);
  const [a, b] = [toRgb(colors[i]), toRgb(colors[i + 1])];
  const mix = a.map((c, j) => Math.round(c + (b[j] - c) * k));
  return `rgb(${mix.join(', ')})`;
}

// Same color at a given opacity, for fading to transparent without a grey band.
export function withAlpha(rgb: string, alpha: number): string {
  return rgb.replace('rgb(', 'rgba(').replace(')', `, ${alpha})`);
}
