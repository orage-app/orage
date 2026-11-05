// A backup file full of data (a year of storms, one under way today, ~200 days of journal pages,
// light rain days), for checking the release build on a phone: restore it in Settings or on
// Welcome. Nothing of it goes in the app (src/dev/testBackup.ts, made through Jest).
// `npm run test-backup [-- <file>]`; the file is counted back from today, so make a fresh one.
const { spawnSync } = require('child_process');
const os = require('os');
const path = require('path');

const today = new Date();
const day = [today.getFullYear(), today.getMonth() + 1, today.getDate()].map((n) => String(n).padStart(2, '0')).join('-');
const out = path.resolve(process.argv[2] ?? path.join(os.tmpdir(), `orage-test-backup-${day}.json`));

const run = spawnSync('npx', ['jest', '--ci', 'src/dev/__tests__/testBackup.test.ts'], {
  cwd: path.join(__dirname, '..'),
  env: { ...process.env, TEST_BACKUP_OUT: out },
  stdio: 'inherit',
});
if (run.status === 0) console.log(`\nTest backup written: ${out}`);
process.exitCode = run.status ?? 1;
