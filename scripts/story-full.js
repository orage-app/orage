// The story tests' full run (docs/features/story-tests.md §8): more people and random walks, every
// check on every morning, in three time zones (UTC, UTC+14 and UTC-11: "today" must be the phone's
// day everywhere), then once more in French (UTC). Before each release, and after any change to
// skies, the forecast, storm logging, reminders or the copy: `npm run story:full`.
const { spawnSync } = require('child_process');
const path = require('path');

const RUNS = [
  { zone: 'UTC', language: 'en' },
  { zone: 'Pacific/Kiritimati', language: 'en' },
  { zone: 'Pacific/Pago_Pago', language: 'en' },
  { zone: 'UTC', language: 'fr' },
];

let failed = false;
for (const { zone, language } of RUNS) {
  console.log(`\n=== Story tests, full run, TZ=${zone}, ${language} ===`);
  const run = spawnSync('npx', ['jest', '--ci', 'src/domain/__tests__/story'], {
    cwd: path.join(__dirname, '..'),
    env: { ...process.env, TZ: zone, STORY_FULL: '1', STORY_LANG: language },
    stdio: 'inherit',
  });
  if (run.status !== 0) failed = true;
}
process.exitCode = failed ? 1 : 0;
