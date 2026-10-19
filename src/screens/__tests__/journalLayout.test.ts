import fs from 'fs';
import path from 'path';

// TEST_FINDINGS E3: scrolled with the page, the journal's date was sliced under the Close row. It
// sits in the fixed top bar, above the scroll view. (A source check: the screen needs the sheet,
// navigation and stores to render.)
describe('JournalScreen layout', () => {
  const source = fs.readFileSync(path.join(__dirname, '../JournalScreen.tsx'), 'utf8');
  const render = source.slice(source.indexOf('  return (\n    // Nothing is saved'));

  it('keeps the date in the top bar, outside the scroll view', () => {
    const topBar = render.indexOf('<View style={styles.topBar}>');
    const date = render.indexOf('{formatLongDate(date)}');
    const scroll = render.indexOf('<BottomSheetScrollView');
    expect(topBar).toBeGreaterThan(-1);
    expect(date).toBeGreaterThan(topBar);
    expect(date).toBeLessThan(scroll);
    expect(render.match(/formatLongDate\(date\)/g)).toHaveLength(1);
  });
});
