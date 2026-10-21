// Story tests v2 (docs/features/story-tests.md §5): made-up people live a year with Orage the way
// people do (late logs, forgotten ends, light rain, the journal, offers, backups, old storms moved),
// and every promise of §3 looks at every screen each morning. A failure passes only when an open
// finding's exact cause is behind it (known.ts).
import { readdirSync, readFileSync } from 'fs';
import { generateStoryPeople, STORY_KINDS } from '../storyWalk/people';
import { describePeople } from '../storyWalk/suite';

describePeople(['steady', 'irregular', 'varies']);

describe('story people, every kind', () => {
  it('gives the same people on every run', () => {
    expect(generateStoryPeople('irregular', 3)).toEqual(generateStoryPeople('irregular', 3));
  });

  it('walks every kind in one of the storyPeople test files', () => {
    const files = readdirSync(__dirname).filter((f) => f.startsWith('storyPeople.'));
    const text = files.map((f) => readFileSync(`${__dirname}/${f}`, 'utf8')).join('\n');
    expect(STORY_KINDS.filter((k) => !text.includes(`'${k}'`))).toEqual([]);
  });
});
