import { sizes } from '../spacing';

// Tester note 15 (2026-12-05): the stickers read too small. The drawing fills more of its bubble,
// and the bubble itself (and so the journal page's layout) stays the same.
describe('mood sticker sizes', () => {
  it('draws the mood big in its bubble, with room to spare', () => {
    expect(sizes.moodGlyph).toBeGreaterThanOrEqual(32);
    expect(sizes.moodGlyph / sizes.moodBubble).toBeGreaterThan(0.55);
    expect(sizes.moodBubble - sizes.moodGlyph).toBeGreaterThanOrEqual(20);
  });

  it('keeps the bubble and its slot as before', () => {
    expect(sizes.moodBubble).toBe(56);
    expect(sizes.moodSlot).toBe(60);
  });
});
