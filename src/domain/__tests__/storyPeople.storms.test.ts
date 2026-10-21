// Story tests v2 (docs/features/story-tests.md §5): made-up people live a year with Orage the way
// people do (late logs, forgotten ends, light rain, the journal, offers, backups, old storms moved),
// and every promise of §3 looks at every screen each morning. A failure passes only when an open
// finding's exact cause is behind it (known.ts).
import { describePeople } from '../storyWalk/suite';

describePeople(['longStorms', 'shortStorms', 'forgetsEnds']);
