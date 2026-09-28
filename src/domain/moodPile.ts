// A loose pile of mood bubbles: random spots, a little tilt, some overlap. The randomness is
// seeded (by the day), so the pile keeps its shape while the page redraws and looks different
// tomorrow.

export interface PileSpot {
  id: string;
  x: number; // top-left of the bubble, inside the pile
  y: number;
  rotate: number; // degrees
}

export interface PileLayout {
  spots: PileSpot[];
  height: number;
}

// Bubble centres stay at least this share of a bubble apart, so each one keeps enough
// visible surface to tap or grab.
export const MIN_SPACING = 0.72;
const MAX_TILT = 12;
const TRIES = 40;

// Small string hash + mulberry32: the same seed always gives the same sequence.
function seededRandom(seed: string): () => number {
  let h = 1779033703;
  for (let i = 0; i < seed.length; i++) h = Math.imul(h ^ seed.charCodeAt(i), 3432918353);
  let a = h >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Places the bubbles one by one; when one finds no free spot, the pile grows a little taller.
// Each bubble only depends on the ones before it and the starting height (sized for `baseCount`
// bubbles), so adding moods past the base set keeps the others where they were.
export function layoutMoodPile(
  ids: string[],
  width: number,
  bubble: number,
  seed: string,
  baseCount = ids.length
): PileLayout {
  const random = seededRandom(seed);
  const minDistance = bubble * MIN_SPACING;
  const maxX = Math.max(0, width - bubble);
  // Start about as tall as the bubbles need when packed loosely.
  let height = Math.max(bubble, Math.round((baseCount * (bubble * 0.95) ** 2) / Math.max(width, bubble)));
  const spots: PileSpot[] = [];

  for (const id of ids) {
    let spot: PileSpot | undefined;
    while (!spot) {
      for (let i = 0; i < TRIES && !spot; i++) {
        const x = random() * maxX;
        const y = random() * (height - bubble);
        if (spots.every((s) => Math.hypot(s.x - x, s.y - y) >= minDistance)) {
          spot = { id, x, y, rotate: (random() * 2 - 1) * MAX_TILT };
        }
      }
      if (!spot) height += bubble / 4;
    }
    spots.push(spot);
  }
  return { spots, height: spots.length ? Math.max(...spots.map((s) => s.y)) + bubble : 0 };
}
