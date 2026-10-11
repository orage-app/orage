import fs from 'fs';
import path from 'path';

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
