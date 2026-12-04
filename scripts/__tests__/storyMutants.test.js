const fs = require('fs');
const path = require('path');
const { MUTANTS } = require('../storyMutants');

// Each planted bug changes text that's still in the app exactly once, so `npm run story:mutants`
// never silently skips one (docs/features/story-tests.md §7).
describe('story mutants', () => {
  it('are the 31 of the spec, numbered in order', () => {
    expect(MUTANTS.map((m) => m.id)).toEqual(Array.from({ length: 31 }, (_, i) => i + 1));
  });

  it.each(MUTANTS.map((m) => [m.id, m]))('#%i still finds its text exactly once', (_, m) => {
    const source = fs.readFileSync(path.join(__dirname, '..', '..', m.file), 'utf8');
    expect(source.split(m.from).length - 1).toBe(1);
    expect(m.to).not.toBe(m.from);
  });
});
