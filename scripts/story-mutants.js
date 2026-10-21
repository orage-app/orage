// Planted bugs (docs/features/story-tests.md §7): each one small change to the app's code, made on a
// copy (never in the working tree, never committed); the story tests run on that copy and must
// fail. Prints which promises caught each bug, and the score. Before each release:
// `npm run story:mutants` (about 30 runs of the story tests; `--only 3,7` runs some).
const { spawnSync } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const STORY_TESTS = 'src/domain/__tests__/story';

const { MUTANTS } = require('./storyMutants');

const only = process.argv.includes('--only') ? process.argv[process.argv.indexOf('--only') + 1].split(',').map(Number) : null;

// One copy of the sources for every run; node_modules and assets are shared, not copied.
const copy = fs.mkdtempSync(path.join(os.tmpdir(), 'orage-mutants-'));
for (const name of ['src', 'package.json', 'app.json', 'tsconfig.json']) {
  fs.cpSync(path.join(ROOT, name), path.join(copy, name), { recursive: true });
}
for (const name of ['node_modules', 'assets']) fs.symlinkSync(path.join(ROOT, name), path.join(copy, name));

function runStoryTests() {
  const result = spawnSync('npx', ['jest', '--ci', STORY_TESTS], { cwd: copy, encoding: 'utf8', maxBuffer: 256 * 1024 * 1024 });
  const output = `${result.stdout}\n${result.stderr}`;
  // Promise ids at the start of a reported failure ("D3 | random #3001 | …").
  const caughtBy = [...new Set([...output.matchAll(/"([A-L]\d+b?) \| /g)].map((m) => m[1]))].sort();
  return { failed: result.status !== 0, caughtBy, crashed: /Test suite failed to run/.test(output) };
}

const results = [];
try {
  const clean = runStoryTests();
  if (clean.failed) throw new Error('The story tests fail without any planted bug: fix them first.');
  for (const mutant of MUTANTS.filter((m) => !only || only.includes(m.id))) {
    const file = path.join(copy, mutant.file);
    const source = fs.readFileSync(file, 'utf8');
    const count = source.split(mutant.from).length - 1;
    if (count !== 1) {
      results.push({ ...mutant, outOfDate: true });
      console.log(`#${mutant.id} ${mutant.name}: OUT OF DATE (its text is found ${count} times in ${mutant.file})`);
      continue;
    }
    fs.writeFileSync(file, source.replace(mutant.from, mutant.to));
    const run = runStoryTests();
    fs.writeFileSync(file, source);
    results.push({ ...mutant, ...run });
    const by = run.crashed ? 'a test crashed' : run.caughtBy.join(' ') || 'a test failed';
    const verdict = run.failed ? `caught (${by})` : mutant.unreachable ? `not reached by the walk: ${mutant.unreachable}` : 'MISSED';
    console.log(`#${mutant.id} ${mutant.name}: ${verdict}  [meant: ${mutant.meant.join(' ')}]`);
  }
} finally {
  fs.rmSync(copy, { recursive: true, force: true });
}

const ran = results.filter((r) => !r.outOfDate);
const caught = ran.filter((r) => r.failed);
const recorded = ran.filter((r) => !r.failed && r.unreachable);
const missed = ran.filter((r) => !r.failed && !r.unreachable);
console.log(`\nCaught ${caught.length} of ${ran.length} planted bugs; ${recorded.length} out of the walk's reach, with a recorded reason.`);
if (missed.length) console.log(`Missed: ${missed.map((r) => `#${r.id}`).join(', ')} (each needs a new promise or a recorded reason, §7).`);
process.exitCode = results.some((r) => r.outOfDate) || missed.length ? 1 : 0;
