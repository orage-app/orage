import fs from 'fs';
import path from 'path';
import { colors } from '../colors';

// AGENTS rules checked over the source: tokens from src/theme, haptics on a few moments only.
const SRC = path.join(__dirname, '../..');

function sourceFiles(dir = SRC): string[] {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) return entry.name === '__tests__' || entry.name === 'theme' ? [] : sourceFiles(full);
    return /\.tsx?$/.test(entry.name) ? [full] : [];
  });
}

const relative = (file: string) => path.relative(SRC, file);

describe('theme tokens', () => {
  it('no raw opacity values in styles (use opacities)', () => {
    const offenders = sourceFiles().filter((file) => /opacity: 0?\.\d/.test(fs.readFileSync(file, 'utf8')));
    expect(offenders.map(relative)).toEqual([]);
  });
});

// One action colour for the whole app, the navy of the primary buttons (TEST_FINDINGS P3): switches,
// the journal's buttons and links, the Calendar's journal dot. Teal left the theme.
describe('action colour', () => {
  it('switches and the journal accent are the navy of the primary buttons', () => {
    expect(colors.toggleOn).toBe(colors.textPrimary);
    expect(colors.handAccent).toBe(colors.textPrimary);
  });

  // TEST_FINDINGS E23: the journal note's cursor was Android's teal.
  it('the cursor and selection are navy, on every text field', () => {
    expect(colors.textInput.cursorColor).toBe(colors.textPrimary);
    expect(colors.textInput.selectionHandleColor).toBe(colors.textPrimary);
    expect(colors.textInput.selectionColor).toBe('rgba(15, 23, 42, 0.2)');
    const fields = sourceFiles().flatMap((file) => {
      const source = fs.readFileSync(file, 'utf8');
      return [...source.matchAll(/<(\w*TextInput|NoteInput)\s[\s\S]*?\/>/g)].map((m) => ({ file: relative(file), tag: m[0] }));
    });
    expect(fields.length).toBeGreaterThan(0);
    // The journal note writes in handwriting ink, with its own cursor (below); every other field in navy.
    const isNote = ({ tag }: { tag: string }) => tag.startsWith('<NoteInput');
    expect(fields.filter((field) => !isNote(field) && !field.tag.includes('{...colors.textInput}'))).toEqual([]);
    expect(fields.filter(isNote).map(({ tag }) => tag.includes('{...colors.handTextInput}'))).toEqual([true]);
  });

  // The journal note: a navy cursor beside grey-brown handwriting read as a black bar (user, 2026-12-08).
  it('the journal note’s cursor is in the faint handwriting ink, its selection the landing’s light blue', () => {
    // A solid bar of the full ink read darker than the thin letters: the placeholder's faint ink.
    expect(colors.handTextInput.cursorColor).toBe(colors.handInkFaint);
    expect(colors.handTextInput.selectionHandleColor).toBe(colors.handInk);
    // The landing page's selection (orage-landing, tokens.css --og-selection): the two match.
    expect(colors.handTextInput.selectionColor).toBe('rgba(120, 155, 205, 0.3)');
  });

  it('no teal anywhere in the source or the theme', () => {
    const files = [...sourceFiles(), path.join(SRC, 'theme/colors.ts')];
    expect(files.filter((file) => /#5f958d/i.test(fs.readFileSync(file, 'utf8'))).map(relative)).toEqual([]);
  });
});

describe('sheets', () => {
  // TEST_FINDINGS E2: a see-through sheet let the screen's links show through its bottom.
  it('are opaque', () => {
    expect(colors.sheetTint).toMatch(/^#[0-9a-f]{6}$/i);
  });
});

describe('haptics', () => {
  // The tab bar, a storm change confirmed, onboarding finished, a mood dropped, a journal page saved.
  const ALLOWED = [
    'navigation/FloatingTabBar.tsx',
    'components/cycles/StormDetail.tsx',
    'components/home/StormForm.tsx',
    'screens/onboarding/OnboardingScreen.tsx',
    'components/journal/MoodBubbles.tsx',
    'screens/JournalScreen.tsx',
  ];

  it('buzz only on the allowed moments', () => {
    const buzzing = sourceFiles()
      .filter((file) => /haptics\.\w+\(/.test(fs.readFileSync(file, 'utf8')))
      .map(relative)
      .filter((file) => !file.startsWith('components/ui/'));
    expect(buzzing.sort()).toEqual([...ALLOWED].sort());
  });
});

describe('dev tools', () => {
  // Only a require under __DEV__ keeps them out of the release bundle; a static import ships them.
  it('are never imported statically outside src/dev', () => {
    const offenders = sourceFiles()
      .filter((file) => !relative(file).startsWith('dev/'))
      .filter((file) => /^import [^;]*from '[./]*\/dev\//m.test(fs.readFileSync(file, 'utf8')));
    expect(offenders.map(relative)).toEqual([]);
  });
});
