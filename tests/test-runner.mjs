// Checks the test runner itself (scripts/test.mjs) and its cache of results (scripts/test-cache.mjs): node tests/test-runner.mjs
// If the cache missed some input, a broken change would look tested. That is why a small repository with its own tests is built here,
// the runner really runs them in it, and then one kind of input after another changes and it checks that exactly the affected tests have to run again.
import { execFileSync, spawnSync } from 'child_process';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { fileURLToPath } from 'url';
import { openCache, inputsFromTrace } from '../scripts/test-cache.mjs';
import {
  PARTS,
  fileParts,
  names,
  estimate,
  HELPERS,
  afterBuild,
  TESTS,
  tasks,
  secondsText,
  dependent,
} from '../scripts/test.mjs';
import { divide, chooseCases } from './cases.mjs';

const REPO_ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
let errorCount = 0;
const over = (kind, ok, what = '') => {
  console.log(
    `${ok ? 'ok   ' : 'ERROR'} ${kind}${what === '' ? '' : ': ' + (typeof what == 'string' ? what : JSON.stringify(what))}`,
  );
  if (!ok) errorCount++;
};

// ---------- table of tests
{
  const fileList = fs
      .readdirSync(path.join(REPO_ROOT, 'tests'))
      .filter((f) => f.endsWith('.mjs') && !f.startsWith('_'))
      .map((f) => f.slice(0, -4)),
    unlistedOnes = Object.keys(TESTS).filter((j) => TESTS[j].unlisted);
  over(
    'every test is listed in TESTS (scripts/test.mjs), otherwise npm test would never choose it',
    !unlistedOnes.length,
    unlistedOnes.join(', '),
  );
  over(
    'every listed test exists',
    Object.keys(TESTS).every((j) => fileList.includes(j)),
    Object.keys(TESTS)
      .filter((j) => !fileList.includes(j))
      .join(', '),
  );
  over(
    'the helper files exist',
    [...HELPERS].every((j) => fileList.includes(j)),
  );
  over(
    'tests have only known sections',
    Object.values(TESTS).every((t) => t.parts.every((c) => PARTS.includes(c))),
  );
  const without = Object.keys(TESTS).filter((j) => TESTS[j].species != 'unit' && !TESTS[j].parts.length);
  over('every test above tier 0 belongs to some section', !without.length, without.join(', '));
  const nowhere = fs.readdirSync(path.join(REPO_ROOT, 'src')).filter((f) => !fileParts('src/' + f).length);
  over('every file in src/ belongs to some section', !nowhere.length, nowhere.join(', '));
  const z = dependent(['tests/browser-pool.mjs']);
  over(
    'a change of a shared file also chooses the tests that have it through another one',
    z.has('sound') && z.has('zoom-in') && !z.has('layout'),
    [...z].length,
  );
  over(
    'a change of a script chooses the tests that load it',
    dependent(['scripts/dev.mjs']).has('lab-browser') && !dependent(['scripts/dev.mjs']).has('picking'),
  );
}

// ---------- parts: together always everything, nothing twice
{
  const P = Array.from({ length: 23 }, (_, i) => ({ kind: 'p' + i, s: 1 + ((i * 7) % 11) }));
  let ok = true;
  for (let n = 1; n <= 23; n++) {
    const d = Array.from({ length: n }, (_, k) => chooseCases(P, ['node', 't', `--part=${k + 1}/${n}`]));
    ok &&= d.flat().length == 23 && new Set(d.flat()).size == 23;
  }
  over('the parts cover every case exactly once', ok);
  const s = divide(P, 4).map((d) => d.reduce((a, p) => a + p.s, 0));
  over('the parts are of similar length', Math.max(...s) - Math.min(...s) <= 11, s.join(' '));
  const throws = (a) => {
    try {
      chooseCases(P, ['node', 't', a]);
      return false;
    } catch (e) {
      return true;
    }
  };
  over(
    'a typo in --case, an empty part and a senseless part are errors',
    ['--case=nothing', '--part=24/24', '--part=0/3', '--part=4/3', '--part=a/b'].every(throws),
  );
  const u = tasks('film-full', true);
  over(
    'the runner runs all parts',
    u.length == TESTS['film-full'].pieces && u.every((x, i) => x.args.at(-1) == `--part=${i + 1}/${u.length}`),
    u.length,
  );
}

// ---------- the estimate counts the same way as the schedule
{
  const P = { budget: 4, web: 1, reef: 2 },
    N = (waits) => ({ species: 'node', waits }),
    W = (waits) => ({ species: 'web', waits });
  over(
    'times are rounded to minutes correctly',
    [9.94, 89.4, 89.6, 179.7].map(secondsText).join() == '9.9 s,89 s,1 min 30 s,3 min 00 s',
    [9.94, 89.4, 89.6, 179.7].map(secondsText),
  );
  const D = tasks('film-full', true);
  over(
    'the list of tests tells a whole test from parts',
    names(D) == 'film-full' && names([D[2], D[0]]) == 'film-full 1/5 3/5',
    names([D[2], D[0]]),
  );
  over('estimate: four at once', estimate([], [N(3), N(3), N(3), N(3)], P) == 3);
  over('estimate: browsers one by one', estimate([], [W(5), W(5)], P) == 10);
  over(
    'estimate: a test that runs longer than it should does not promise an end in a moment',
    estimate([{ ...W(5), uz: 400 }], [], P) == 100,
  );
  over('estimate: a running test counts by its remainder', estimate([{ ...W(5), uz: 3 }], [W(5)], P) == 7);
}

// ---------- small repository
const R = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'utes-runner-'))),
  write = (f, t) => (
    fs.mkdirSync(path.dirname(path.join(R, f)), { recursive: true }),
    fs.writeFileSync(path.join(R, f), t)
  ),
  read = (f) => fs.readFileSync(path.join(R, f));
process.on('exit', () => fs.rmSync(R, { recursive: true, force: true }));
for (const f of ['test.mjs', 'test-cache.mjs', 'test-trace.mjs'])
  write('scripts/' + f, fs.readFileSync(path.join(REPO_ROOT, 'scripts', f)));
write('package.json', '{"scripts":{"build":"node scripts/build.mjs"}}');
write('src/game.js', 'game');
write('src/other.js', 'other');
write('src/thread.js', 'thread');
write('src/stream.js', 'stream');
write('src/promise.js', 'promise');
write('src/opened.js', 'opened');
write('data/mesh.bin', Buffer.from([1, 2, 3]));
write('data/scene.json', '{"a":1}');
write('utes-web.html', 'page {"commit":"abc1234"}');
write('tests/deeper.mjs', 'export const x = 1;');
write('tests/helper.mjs', "export { x } from './deeper.mjs';");
write(
  'tests/thread.mjs',
  "import { parentPort } from 'worker_threads';import fs from 'fs';fs.readFileSync('src/thread.js');parentPort.postMessage(1);",
);
// reads in every way that occurs in the tests
write(
  'tests/reader.mjs',
  `import fs, { readFileSync } from 'fs';
import { readFile } from 'fs/promises';
import { Worker } from 'worker_threads';
import { x } from './helper.mjs';
if (x != 1) throw Error('x');
fs.readFileSync(new URL('../src/game.js', import.meta.url));
readFileSync('data/mesh.bin');
fs.closeSync(fs.openSync('src/opened.js'));
await readFile('src/promise.js');
await new Promise((r) => fs.createReadStream('src/stream.js').on('end', r).resume());
fs.readdirSync('data');
fs.existsSync('src/missing.js');
fs.readFileSync('utes-web.html');
await import('../data/scene.json', { with: { type: 'json' } });
await new Promise((r) => {
  const w = new Worker(new URL('./thread.mjs', import.meta.url));
  w.on('message', () => w.terminate().then(r)); // like tests/live-reef.mjs
});
fs.mkdirSync('tests/output', { recursive: true });
fs.writeFileSync('tests/output/picture.png', process.env.SHADE || 'x');
fs.readFileSync('tests/output/picture.png');`,
);
write(
  'tests/small.mjs',
  "import fs from 'fs';if(fs.readFileSync('src/other.js','utf8')=='bad'){console.log('ERROR other is bad');process.exit(1)}",
);
write('tests/program.mjs', "import { execSync } from 'child_process';execSync('ls')");
write('tests/writer.mjs', "import fs from 'fs';fs.writeFileSync('src/added.js','1');fs.rmSync('src/added.js')");
write(
  'tests/blind.mjs',
  "import { Worker } from 'worker_threads';await new Promise((r)=>new Worker('1',{eval:true,execArgv:[],env:{}}).on('exit',r))",
);
write(
  'tests/fromString.mjs',
  "import { Worker } from 'worker_threads';await new Promise((r)=>new Worker('1',{eval:true}).on('exit',r))",
);
// anybody may start git rev-parse: scripts/about.mjs calls it for the commit in the menu
write(
  'tests/commit.mjs',
  "import fs from 'fs';fs.readFileSync('src/game.js');(await import('node:child_process')).execSync('git rev-parse --short HEAD',{stdio:'ignore'})",
);
const git = (...a) =>
  execFileSync('git', a, {
    cwd: R,
    stdio: 'ignore',
    env: {
      ...process.env,
      GIT_AUTHOR_NAME: 't',
      GIT_AUTHOR_EMAIL: 't@t',
      GIT_COMMITTER_NAME: 't',
      GIT_COMMITTER_EMAIL: 't@t',
    },
  });
git('init', '-q');
git('add', '-A');
git('commit', '-qm', 'x', '--no-gpg-sign');

const cleanEnvironment = { ...process.env };
for (const p of ['UTES_TRACE', 'UTES_TESTS', 'SHADE', 'NODE_OPTIONS']) delete cleanEnvironment[p];
const runner = (...a) => {
  const v = spawnSync(process.execPath, ['scripts/test.mjs', ...a], {
    cwd: R,
    encoding: 'utf8',
    env: cleanEnvironment,
  });
  return {
    code: v.status,
    out: v.stdout + v.stderr,
    json: fs.existsSync(path.join(R, 'tests/output/result.json')) ? JSON.parse(read('tests/output/result.json')) : null,
  };
};
const ALL = 'reader,small,program,writer,blind,fromString,commit',
  first = runner('--only=' + ALL);
over(
  'the first run runs everything and passes',
  first.code === 0 && first.json.ran.length == 7 && !first.json.reusedCount.length,
  first.code ? first.out : '',
);

// the cache from this process: its own trace and environment must not get mixed into it
for (const p of ['UTES_TESTS', 'NODE_OPTIONS']) delete process.env[p];
let browser = 'A';
const u = (kind, args = []) => ({ kind, file: `tests/${kind}.mjs`, args }),
  newCache = () => openCache({ root: R, folder: path.join(R, '.git/utes-tests'), browser: () => browser }),
  valid = (kind, args) => !!newCache().findBy(u(kind, args)).valid;
over(
  'what reads only files is remembered',
  valid('reader') && valid('small') && valid('commit'),
  [newCache().findBy(u('reader')).reason, newCache().findBy(u('commit')).reason].join(),
);
for (const [kind, reason] of [
  ['program', /starts ls/],
  ['writer', /writes to src/],
  ['blind', /thread/],
  ['fromString', /thread/],
])
  over(
    `what we are not sure about is not remembered (${kind})`,
    !valid(kind) && reason.test(newCache().findBy(u(kind)).reason),
    newCache().findBy(u(kind)).reason,
  );

// every kind of input: a change → has to run again, a return → valid again
const alter = (what, f, content, waits = true) => {
  const before = fs.existsSync(path.join(R, f)) ? read(f) : null;
  if (content === null) fs.rmSync(path.join(R, f));
  else write(f, content);
  const after = valid('reader'),
    reason = newCache().findBy(u('reader')).reason || '';
  if (before === null) fs.rmSync(path.join(R, f));
  else write(f, before);
  over(
    waits ? `${what} → the test runs again, after putting it back it does not` : `${what} → the result is still valid`,
    after == !waits && valid('reader'),
    reason,
  );
};
alter('change of a test', 'tests/reader.mjs', read('tests/reader.mjs') + '\n');
alter('change of a helper file', 'tests/helper.mjs', 'export const x = 1;');
alter('change of a file that only the helper loads', 'tests/deeper.mjs', 'export const x = 1; ');
alter('change of src/ read through a URL', 'src/game.js', 'differently');
alter('deleted file', 'src/game.js', null);
alter('change of binary data', 'data/mesh.bin', Buffer.from([1, 2, 4]));
alter('change of imported JSON', 'data/scene.json', '{"a":2}');
alter('change of a file read by a stream', 'src/stream.js', 'x');
alter('change of a file read by a promise', 'src/promise.js', 'x');
alter('change of a file opened through openSync', 'src/opened.js', 'x');
alter('change of a file read in a thread', 'src/thread.js', 'x');
alter('a new file in a listed folder', 'data/added.bin', 'x');
alter('a file appears that the test looked for and did not find', 'src/missing.js', 'x');
alter('different content of the built page', 'utes-web.html', 'page 2 {"commit":"abc1234"}');
alter('another commit in the built page', 'utes-web.html', 'page {"commit":"def5678"}', false);
alter('change of a file that the test does not read', 'src/other.js', 'x', false);
alter("the test's own output", 'tests/output/picture.png', 'y', false);
for (const f of ['test.mjs', 'test-cache.mjs', 'test-trace.mjs'])
  alter(`change of the runner (${f})`, 'scripts/' + f, read('scripts/' + f) + '\n');
over('other options of the test → runs again', !valid('reader', ['--full']));
process.env.SHADE = 'blue';
over(
  'a variable is set that the test reads → runs again',
  !valid('reader') && valid('small'),
  newCache().findBy(u('reader')).reason,
);
delete process.env.SHADE;

// environment: it is rewritten in the entry as if it had been made elsewhere
const folder = path.join(R, '.git/utes-tests/results/reader'),
  entry = path.join(
    folder,
    fs.readdirSync(folder).find((f) => f.endsWith('.json')),
  ),
  original = fs.readFileSync(entry, 'utf8'),
  rewrite = (what, f) => {
    const z = JSON.parse(original);
    f(z);
    fs.writeFileSync(entry, JSON.stringify(z));
    const p = newCache().findBy(u('reader'));
    over(`${what} → runs again`, !p.valid, p.reason);
    fs.writeFileSync(entry, original);
  };
rewrite('another version of Node', (z) => (z.environment.node = 'v1.0.0'));
rewrite('another system', (z) => (z.environment.machine = 'other'));
rewrite('another time zone', (z) => (z.environment.language = 'other'));
rewrite('different browser', (z) => Object.assign(z, { playwright: true, browser: 'B' }));
rewrite('a result older than two weeks', (z) => (z.when -= 15 * 864e5));
rewrite('a damaged entry', (z) => delete z.inputs);

// an input changes while the test is running: we do not know what it saw
{
  const trace = '["start",0]\n["f","tests/small.mjs"]\n["f","src/other.js"]\n',
    P = newCache();
  const uk = { kind: 'during', file: 'tests/small.mjs', args: [] };
  over(
    'an input changed during the run is not saved',
    /while/.test(P.save(uk, trace, { from: Date.now() - 1e6, s: 1 }) || '') && !newCache().findBy(uk).valid,
  );
  over(
    'an input that disappeared during the run is not saved',
    /while/.test(
      P.save(uk, trace + '["f","src/gone.js"]\n', { from: fs.statSync(path.join(R, 'src')).ctimeMs - 1, s: 1 }) || '',
    ),
  );
  over(
    'without a trace it is not saved',
    !!inputsFromTrace('', 'tests/small.mjs').uncertain &&
      !!inputsFromTrace('["start",0]\n', 'tests/small.mjs').uncertain,
  );
}

// ---------- the whole runner a second time: it reuses, says what, and never reuses a failure
const kinds = runner('--only=' + ALL);
over(
  'the second run reuses what has not changed and says so',
  kinds.code === 0 && kinds.json.reusedCount.join() == 'reader,small,commit' && /reused \(3\).*reader/.test(kinds.out),
  kinds.json.reusedCount.join(),
);
over('--fresh runs everything', runner('--only=reader,small', '--fresh').json.ran.length == 2);
write('src/other.js', 'bad');
const bad = runner('--only=reader,small');
over(
  'a failure: code 1, the line with the error, the command to run and the whole output in a file',
  bad.code === 1 &&
    /ERROR other is bad/.test(bad.out) &&
    /again: node tests\/small\.mjs/.test(bad.out) &&
    /FAILED: small/.test(bad.out) &&
    /other is bad/.test(read('tests/output/logs/small.txt')),
  bad.code === 1 ? '' : bad.out,
);
over('a failure is not remembered', runner('--only=small').code === 1);
// the same content passed once and has failed now: the earlier success has to disappear
{
  const P = newCache(),
    uk = { kind: 'random', file: 'tests/small.mjs', args: [] };
  P.save(uk, '["start",0]\n["f","tests/small.mjs"]\n', { from: Date.now() + 1e4, s: 1 });
  const before = !!newCache().findBy(uk).valid;
  newCache().forget(uk);
  over('when the same thing fails later, the earlier success disappears', before && !newCache().findBy(uk).valid);
}
over('an unknown option is an error, not a silent nothing', runner('--section=life').code === 1);
// a test without cases would ignore the option, or would choose nothing by it and pass without checking anything
{
  const v = runner('--only=reader', '--case=music');
  over(
    '--case for a test without cases is an error, not an empty success',
    v.code === 1 && /is not split into cases/.test(v.out),
    v.out.trim().slice(0, 80),
  );
}
{
  const P = () => ({
      reused: [
        { kind: 'page', inputs: { 'f|utes-web.html': 'x' } },
        { kind: 'sources', inputs: { 'f|src/game.js': 'x' } },
      ],
      running: [],
    }),
    old = afterBuild(P(), 'a change in src/fish.js'),
    fresh = afterBuild(P(), null);
  over(
    'after a change of the sources --list does not promise to reuse a test that reads the built page',
    old.running.map((u) => u.kind).join() == 'page' &&
      /src\/fish/.test(old.running[0].reason) &&
      old.reused.length == 1 &&
      fresh.reused.length == 2,
  );
}
process.exit(errorCount ? 1 : 0);
