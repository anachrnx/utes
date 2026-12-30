// Tests in four tiers. A single shared budget controls how many run at once, so reef threads do not multiply with the number of tests.
//   npm run test:unit                    tier 0: only Node, no browser and no build, under 3 s. Runs on GitHub too
//   npm test                             tier 1: tier 0 and the tests of the parts of the game that git diff against main touches
//   npm run test:full                    tier 2: everything and always again, before a release
// Options (after --, for example npm test -- --list):
//   --list                 runs nothing, only prints what would run and why, what would be reused and how long it takes
//   --section=life,film    tests of the listed parts instead of those from git
//   --only=picking,sound   only the listed tests
//   --case=bar             with a single --only: only the cases with this in the name (tests/cases.mjs)
//   --long                 also the tests longer than 40 s
//   --fresh                reuse nothing and run everything again;  --reuse  allows reusing in test:full too
//   --power=auto|quiet|balanced|turbo      how much may run at once (auto: quiet on battery, balanced on AC and turbo for the whole suite)
//   --verbose              every finished test on its own line even where the output is not read by a person
// What passed and has had no change of any input since then is reused from the cache (scripts/test-cache.mjs). A failure is printed at once, the whole output
// of every test is in tests/output/logs/ and a summary for machines in tests/output/result.json.
// Tier 3 is the reef in your hand: #lab= in the browser, the simulator (npm run sim:check) and a real phone.
import { spawn, execFileSync } from 'child_process';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { fileURLToPath, pathToFileURL } from 'url';
import { fingerprints, openCache, BUILT, TRACE } from './test-cache.mjs';
const REPO_ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
process.chdir(REPO_ROOT);

// species: node = one core, even with one reef; reef = several threads with reefs (tests/live-reef.mjs); web = a browser.
// s = how many seconds the whole test takes on an Apple M5 Pro in the balanced mode; until a duration is measured here, the order and the estimate follow it.
// pieces = into how many independent parts it is split (tests/cases.mjs); full = how it differs in the whole suite;
// long = waits for the whole suite even if it would fit into npm test
const T = (species, s, parts = [], o = {}) => ({ species, s, parts, ...o });
export const TESTS = {
  // tier 0
  texts: T('unit', 1),
  narration: T('unit', 1),
  'webgpu-methods': T('unit', 1),
  'glsl-wgsl': T('unit', 1),
  'camera-limits': T('unit', 1),
  'saving-mode': T('unit', 1),
  'whole-reef': T('unit', 1),
  layout: T('unit', 1),
  'above-water': T('unit', 1),
  'film-camera': T('unit', 1),
  random: T('unit', 1),
  lab: T('unit', 1),
  'lab-rewind': T('unit', 2),
  'test-runner': T('unit', 2),
  // reef in Node
  ecosystem: T('reef', 130, ['life']),
  'stuck-fish': T('reef', 115, ['life']),
  'history-same': T('reef', 25, ['life'], { long: true }),
  'rare-events': T('reef', 20, ['life']),
  continuity: T('reef', 9, ['life', 'ui']),
  director: T('reef', 37, ['film']),
  'film-all-shots': T('node', 11, ['film', 'life']),
  'film-full': T('reef', 420, ['film'], { pieces: 5 }),
  'big-fish': T('web', 22, ['film', 'life'], { pieces: 2 }),
  'manta-fish': T('web', 9, ['film', 'life']),
  narrator: T('web', 19, ['film', 'ui']),
  'record-narration': T('web', 12, ['film'], { long: true }),
  'film-transitions': T('reef', 20, ['film']),
  lenses: T('node', 2, ['camera', 'life']),
  timeline: T('reef', 2, ['ui', 'life']),
  research: T('node', 4, ['ui']),
  // browser
  'compare-renderers': T('web', 24, ['render'], {
    args: ['--smoke'],
    pieces: 2,
    full: { args: ['--full'], s: 229, pieces: 8 },
  }),
  'webgl-fallback': T('web', 7, ['render']),
  'change-while-loading': T('web', 3, ['render', 'ui']),
  'webgpu-pipelines': T('web', 9, ['render', 'perf']),
  'still-after-scroll': T('web', 4, ['render', 'camera']),
  'under-surface': T('web', 3, ['render']),
  'turn-fill': T('web', 12, ['render', 'camera']),
  'free-camera': T('web', 55, ['camera']),
  'camera-angles': T('web', 60, ['camera', 'render']),
  navigation: T('reef', 12, ['camera']),
  picking: T('web', 17, ['camera']),
  'zoom-in': T('web', 30, ['camera']),
  'film-frame': T('web', 45, ['film'], { pieces: 3 }),
  'film-hard-cut': T('web', 194, ['film'], { pieces: 4 }),
  'creature-card': T('web', 107, ['ui'], { pieces: 3 }),
  english: T('web', 76, ['ui'], { pieces: 2 }),
  menu: T('web', 39, ['ui']),
  sound: T('web', 23, ['ui']),
  'webkit-viewports': T('web', 3, ['ui']),
  'lab-browser': T('web', 17, ['life', 'perf']),
  'frame-parts': T('web', 62, ['perf']),
};
// new files in tests/ run even without an entry here, but only in tier 2; tests/test-runner.mjs reports that the entry is missing
// history-cost is a measurement for a person, history-same checks that the reef is the same with and without the history
export const HELPERS = new Set(['live-reef', 'browser-pool', 'repro', 'stuck-probe', 'cases', 'history-cost']);
for (const f of fs.readdirSync('tests').filter((f) => f.endsWith('.mjs'))) {
  const j = f.slice(0, -4);
  if (TESTS[j] || HELPERS.has(j) || j.startsWith('_')) continue;
  const s = fs.readFileSync('tests/' + f, 'utf8');
  TESTS[j] = T(/chromium|webkit/.test(s) ? 'web' : /live-reef/.test(s) ? 'reef' : 'node', 30, [], { unlisted: true });
}

export const PARTS = ['life', 'render', 'camera', 'film', 'ui', 'perf'];
// which file belongs to which part; the first match counts. What is not found has no tests of its own (documentation, infra)
const MAP = [
  [
    /^src\/(director|film-|narrator)|^data\/(film-scripts|narration)|^docs\/film\/shots|^scripts\/(narration|validate)/,
    ['film'],
  ],
  [
    /^src\/(webgpu|glsl|gl\b|generated|materials|postprocess|light|render-targets|shadows|tiles|scheduler|edge-color|frame\.|sky|above-water|whole-reef)/,
    ['render'],
  ],
  [/^src\/(fish|anemone|corals|coral-spawning|plankton|jellyfish|hazards|moray|turtle|manta)\.js/, ['life', 'render']],
  [
    /^src\/(life|needs|fish-movement|collisions|critters|predator|reef-behaviors|visitors|rare-events|ecosystem|disturbances|random|lab)|^data\/.*\.(bin|json)|^tests\/lab\//,
    ['life'],
  ],
  [/^src\/(camera|free-camera|lenses|picking|viewport)/, ['camera']],
  [/^src\/(performance-overlay|frame-parts|pipeline-diag|saving-mode)/, ['perf']],
  [
    /^src\/(texts|layout|menu|dev-menu|panel|research|timeline|atlas|creature-card|loader|loading-screen|sound|music|unpack)|^TERMS|^scripts\/(texts|about|loading-screen)/,
    ['ui'],
  ],
  [/^src\/core\.js/, ['life', 'render', 'camera']],
  [/^scripts\/(build|pack|assets|presets)|^data\/.*\.jpg/, ['render', 'ui']],
  [/^src\//, PARTS],
];
export const fileParts = (f) => (MAP.find(([r]) => r.test(f)) || [, []])[1];

// tests that load one of the changed files in tests/ or scripts/ directly or through another shared file
export function dependent(fileList) {
  const names = [...new Set([...Object.keys(TESTS), ...HELPERS])],
    source = Object.fromEntries(
      names.map((j) => [j, fs.existsSync(`tests/${j}.mjs`) ? fs.readFileSync(`tests/${j}.mjs`, 'utf8') : '']),
    ),
    loads = (filePath) => names.filter((j) => source[j].includes(`'${filePath}'`)),
    all = new Set(
      fileList.flatMap((f) =>
        /^scripts\/[\w-]+\.mjs$/.test(f)
          ? loads('../' + f)
          : /^tests\/[\w-]+\.mjs$/.test(f)
            ? loads(f.replace('tests/', './'))
            : [],
      ),
    );
  for (const p of all) for (const j of loads(`./${p}.mjs`)) all.add(j); // a Set may grow while it is being walked through
  return new Set([...all].filter((j) => TESTS[j]));
}

const output = (p, a) => {
  try {
    return execFileSync(p, a, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
  } catch (e) {
    return '';
  }
};
// changes against main and also what is not committed yet
export function changed() {
  const basis =
    ['origin/main', 'main'].map((v) => output('git', ['merge-base', 'HEAD', v]).trim()).find(Boolean) || 'HEAD';
  return [
    ...new Set(
      [output('git', ['diff', '--name-only', basis]), output('git', ['ls-files', '--others', '--exclude-standard'])]
        .join('\n')
        .split('\n')
        .filter(Boolean),
    ),
  ];
}

// how many units of work may run at once: a Node test 1, a reef as many as it gets threads, a browser 2
const CORES = os.availableParallelism(),
  POWER = {
    quiet: { budget: Math.min(3, CORES), web: 1, reef: 2 },
    balanced: { budget: Math.max(2, Math.min(10, Math.floor(CORES * 0.6))), web: 2, reef: 4 },
    turbo: { budget: Math.max(2, CORES - 2), web: 3, reef: 6 },
  };
// the whole suite runs only before a release with nothing beside it, so on AC it gets almost the whole computer
export const powerFrom = (v, full = false) => {
  if (POWER[v]) return v;
  if (v != 'auto') throw Error('unknown --power=' + v);
  return process.platform == 'darwin' && /Battery Power/.test(output('pmset', ['-g', 'batt']))
    ? 'quiet'
    : full
      ? 'turbo'
      : 'balanced';
};

const LONG_MS = 40; // s
const LIMIT = 15; // minutes for one test, even on a computer that is busy with something else
const HEARTBEAT = 20; // after how many seconds of silence it says what is running; outside a terminal
const testCount = (n) => `${n} ${n == 1 ? 'test' : n > 1 && n < 5 ? 'tests' : 'tests'}`;
export const secondsText = (s) => {
  const c = Math.round(s);
  return s < 9.95
    ? s.toFixed(1) + ' s'
    : c < 90
      ? c + ' s'
      : `${Math.floor(c / 60)} min ${String(c % 60).padStart(2, '0')} s`;
};

// test → tasks: every part separately. Extra args (--case=) turn the splitting off
export function tasks(kind, full, extra = []) {
  const t = { ...TESTS[kind], ...(full ? TESTS[kind].full : null) },
    n = extra.length ? 1 : t.pieces || 1;
  return Array.from({ length: n }, (_, i) => ({
    test: kind,
    kind: n > 1 ? `${kind} ${i + 1}/${n}` : kind,
    file: `tests/${kind}.mjs`,
    args: [...(t.args || []), ...extra, ...(n > 1 ? [`--part=${i + 1}/${n}`] : [])],
    species: t.species,
    s: t.s / n,
    split: n > 1,
  }));
}
const hasCases = (kind) =>
  TESTS[kind].species != 'unit' &&
  fs.existsSync(`tests/${kind}.mjs`) &&
  /from '\.\/cases\.mjs'/.test(fs.readFileSync(`tests/${kind}.mjs`, 'utf8'));
const command = (u) => ['node', u.file, ...u.args].join(' ');

// Schedule: who in the queue may run right away. The estimate of the remaining time counts the same way, so it matches reality
const cost = (u, P) =>
  Math.min(P.budget, u.species == 'web' ? 2 : u.species == 'reef' ? (u.split ? Math.ceil(P.reef / 2) : P.reef) : 1);
const fits = (u, running, P) =>
  running.reduce((a, x) => a + cost(x, P), 0) + cost(u, P) <= P.budget &&
  (u.species != 'web' || running.filter((x) => x.species == 'web').length < P.web);
export function estimate(running, queueList, P) {
  let time = 0,
    // what has been running longer than it should probably will not end right away: another quarter of the elapsed time is added to it
    B = running.map((u) => ({ u, end: u.uz < u.waits ? Math.max(0.5, u.waits - u.uz) : Math.max(0.5, u.uz / 4) }));
  const F = [...queueList];
  for (;;) {
    for (let i = 0; i < F.length; i++)
      if (
        fits(
          F[i],
          B.map((b) => b.u),
          P,
        )
      )
        B.push({ u: F[i], end: time + F.splice(i--, 1)[0].waits });
    if (!B.length) return time;
    time = Math.min(...B.map((b) => b.end));
    B = B.filter((b) => b.end > time);
  }
}

const childList = new Set();
const killAll = (d) => {
  try {
    process.kill(-d.pid, 'SIGKILL'); // with grandchildren too, such as a browser
  } catch (e) {}
};
const TEMPORARY = path.join(os.tmpdir(), `utes-test-${process.pid}`);
let stop = 0;
// runs a script and records what it reads
function launch(args, env = {}) {
  return new Promise((ok) => {
    fs.mkdirSync(TEMPORARY, { recursive: true });
    const from = Date.now(),
      whereTo = path.join(TEMPORARY, `trace-${stop++}`),
      d = spawn(process.execPath, ['--import', pathToFileURL(path.resolve(TRACE)).href, ...args], {
        env: { ...process.env, ...env, UTES_TRACE: whereTo },
        detached: true,
      });
    let out = '',
      inTime = true;
    childList.add(d);
    for (const p of [d.stdout, d.stderr]) p.setEncoding('utf8').on('data', (x) => (out += x));
    const ending = setTimeout(() => ((inTime = false), killAll(d)), LIMIT * 60000);
    d.on('close', (code) => {
      clearTimeout(ending);
      childList.delete(d);
      const trace = fs.existsSync(whereTo) ? fs.readFileSync(whereTo, 'utf8') : '';
      fs.rmSync(whereTo, { force: true });
      ok({
        ok: code === 0,
        from,
        s: (Date.now() - from) / 1000,
        out: inTime ? out : out + '\ndid not finish within ' + LIMIT + ' minutes',
        trace,
      });
    });
  });
}

// what is built and why it has to be done again (reason), or null when the build is fresh
function buildTask(cache) {
  const buildSteps = JSON.parse(fs.readFileSync('package.json', 'utf8'))
      .scripts.build.split('&&')
      .map((k) => k.trim().split(/\s+/)),
    task = { kind: 'build', file: buildSteps[0][1], args: buildSteps.flat() },
    outputs = () => {
      const o = fingerprints();
      return [
        o('f|utes-web.html'),
        o('d|web|rec'),
        ...(fs.existsSync('web')
          ? fs
              .readdirSync('web', { recursive: true })
              .sort()
              .map((f) => o('f|' + path.join('web', f)))
          : []),
      ].join();
    };
  if (buildSteps.some((k) => k[0] != 'node'))
    throw Error('the build script in package.json should be node … && node …');
  const { valid, reason } = cache.findBy(task);
  return {
    buildSteps,
    task,
    outputs,
    reason: valid ? (valid.output === outputs() ? null : 'the built web has changed') : reason,
  };
}
// --list does not build: when the build is old, a test that reads the page would look done according to it, and yet it will run after the build
export const afterBuild = ({ reused, running }, reason) => {
  const reads = (u) => reason && Object.keys(u.inputs || {}).some((k) => BUILT.test(k.split('|')[1]));
  for (const u of reused) if (reads(u)) u.reason = `${reason}, the page will be built again`;
  return { reused: reused.filter((u) => !reads(u)), running: [...running, ...reused.filter(reads)] };
};

// Builds web/ and utes-web.html when some file they are made from has changed since the last time, or somebody changed them.
// What the build reads is recorded the same way as for a test.
async function build(cache, again) {
  const { buildSteps, task, outputs, reason } = buildTask(cache);
  if (!again && !reason) return;
  for (let attempt = 0; ; attempt++) {
    let trace = '';
    const from = Date.now();
    for (const k of buildSteps) {
      const v = await launch(k.slice(1));
      if (!v.ok) throw Error('the build failed\n' + v.out.trim().split('\n').slice(-20).join('\n'));
      trace += v.trace;
    }
    const s = (Date.now() - from) / 1000,
      uncertain = cache.save(task, trace, { from, s, extra: { output: outputs() }, mayWrite: BUILT });
    console.log(`built in ${secondsText(s)}${uncertain ? ` (next time again: ${uncertain})` : ''}`);
    // the sources changed during the build: the page could be half old
    if (!/while/.test(uncertain || '') || attempt == 2) return;
  }
}

// only one worktree on the computer may run the full suite, the others wait
const LOCK_FILE = path.join(os.tmpdir(), 'utes-test-full.lock');
// the file is created by linking, so it has the process number right away; another worktree would take an empty lock for an abandoned one
async function lockIt() {
  const mine = `${LOCK_FILE}.${process.pid}`,
    readSaved = (f) => {
      try {
        return +fs.readFileSync(f, 'utf8');
      } catch (e) {
        return 0;
      }
    };
  fs.writeFileSync(mine, String(process.pid));
  process.on('exit', () => {
    fs.rmSync(mine, { force: true });
    if (readSaved(LOCK_FILE) == process.pid) fs.rmSync(LOCK_FILE, { force: true });
  });
  for (let told = false; ;) {
    try {
      fs.linkSync(mine, LOCK_FILE);
      return;
    } catch (e) {
      if (e.code != 'EEXIST') throw e;
      const pid = readSaved(LOCK_FILE);
      let alive = pid > 0;
      try {
        if (alive) process.kill(pid, 0);
      } catch (e2) {
        alive = e2.code == 'EPERM';
      }
      if (!alive) {
        // an abandoned lock is moved aside; if somebody else got it in the meantime, it is given back
        const old = mine + '.old';
        try {
          fs.renameSync(LOCK_FILE, old);
          if (readSaved(old) != pid) fs.linkSync(old, LOCK_FILE);
        } catch (e2) {}
        fs.rmSync(old, { force: true });
        continue;
      }
      if (!told) console.log(`waiting for the full suite in another worktree to finish (process ${pid})`);
      told = true;
      await new Promise((r) => setTimeout(r, 2000));
    }
  }
}

const OPTIONS = ['only', 'case', 'section', 'long', 'list', 'fresh', 'reuse', 'power', 'verbose', 'help'],
  TIERS = ['unit', 'changed', 'full'];
const usage = () =>
  fs
    .readFileSync(fileURLToPath(import.meta.url), 'utf8')
    .split('\nimport ')[0]
    .replace(/^\/\/ ?/gm, '');

// parts of the same test in one name: film-full 1/5, film-full 3/5 → film-full 1/5 3/5; all parts → film-full
export const names = (U) => {
  const m = new Map();
  for (const u of U) m.set(u.test, [...(m.get(u.test) || []), ...(u.split ? [u.kind.split(' ').at(-1)] : [])]);
  return [...m]
    .map(([j, d]) => (d.length && d.length == +d[0].split('/')[1] ? j : [j, ...d.sort()].join(' ')))
    .join(', ');
};
// from the output of a test only what says where the error is
const excerpt = (out) => {
  const r = out.trim().split('\n'),
    important = r.filter((x) => /ERROR|Repro:|Again:|\b\w*Error\b|Worst case|^\s+at .*(tests|scripts)\//.test(x));
  return (important.length ? important : r.slice(-15))
    .slice(0, 20)
    .map((x) => '      ' + x.trim().slice(0, 260))
    .join('\n');
};

async function main() {
  const A = process.argv.slice(2),
    ma = (k) => A.includes('--' + k),
    value = (k) => (A.find((a) => a.startsWith(`--${k}=`)) || '').slice(k.length + 3),
    unknown = A.find((a) => (a.startsWith('--') ? !OPTIONS.includes(a.slice(2).split('=')[0]) : !TIERS.includes(a)));
  if (ma('help')) return console.log(usage());
  if (unknown)
    throw Error(
      `unknown option ${unknown}, there are: ${OPTIONS.map((v) => '--' + v).join(' ')} (description: --help)`,
    );
  const tier = A.find((a) => TIERS.includes(a)) || 'changed',
    only = value('only'),
    full = tier == 'full',
    caseName = value('case'),
    fresh = ma('fresh') || (full && !only && !ma('reuse')),
    startedAt = Date.now();
  let parts = [],
    entire = full, // with the full comparison of renderers
    pick = Object.keys(TESTS).filter((j) => TESTS[j].species == 'unit');
  if (only) {
    pick = [...new Set(only.split(','))];
    const absent = pick.filter((j) => !TESTS[j]);
    if (absent.length) throw Error(`there is no such test: ${absent}, there are: ${Object.keys(TESTS).join(' ')}`);
  } else if (full) pick = Object.keys(TESTS);
  else if (tier == 'changed') {
    const fileList = changed();
    parts = value('section')
      ? value('section').split(',')
      : PARTS.filter((c) => fileList.some((f) => fileParts(f).includes(c)));
    const wrong = parts.filter((c) => !PARTS.includes(c));
    if (wrong.length) throw Error(`unknown section ${wrong}, there are: ${PARTS}`);
    // what takes longer than LONG_MS waits for the full suite, so that npm test is done in half a minute; --long adds it
    // a changed shared file (tests/browser-pool.mjs…) belongs to all tests that use it
    const usedBy = value('section') ? new Set() : dependent(fileList),
      belongs = Object.keys(TESTS).filter(
        (j) => TESTS[j].species != 'unit' && (usedBy.has(j) || TESTS[j].parts.some((c) => parts.includes(c))),
      );
    pick.push(...belongs.filter((j) => (TESTS[j].s <= LONG_MS && !TESTS[j].long) || ma('long')));
    // only tests that changed
    for (const f of value('section') ? [] : fileList) {
      const j = (f.match(/^tests\/([\w-]+)\.mjs$/) || [])[1];
      if (TESTS[j]) pick.push(j);
    }
    entire = fileList.some((f) => /^src\/(webgpu|glsl-to-wgsl)\.js$/.test(f)) && parts.includes('render');
    pick = [...new Set(pick)];
    console.log(`sections: ${parts.join(', ') || 'none, tier 0 is enough'}`);
    const remaining = belongs.filter((j) => !pick.includes(j));
    if (remaining.length) console.log(`left for the full suite: ${remaining.join(', ')} (--long adds them)`);
  }
  if (caseName && (pick.length != 1 || !only)) throw Error('--case needs exactly one test in --only');
  // another test would ignore the option, or would choose nothing by it and pass without checking anything
  if (caseName && !hasCases(pick[0]))
    throw Error(
      `${pick[0]} is not split into cases (tests/cases.mjs), --case chooses nothing in it; these can do it: ${Object.keys(TESTS).filter(hasCases).join(' ')}`,
    );

  const powerName = powerFrom(value('power') || 'auto', full && !only),
    P =
      tier == 'unit' && !only
        ? { budget: Math.max(2, Math.min(8, CORES)), web: 0, reef: 1 }
        : POWER[powerName],
    all = pick.flatMap((j) => tasks(j, entire, caseName ? [`--case=${caseName}`] : [])),
    browser = all.some((u) => u.species == 'web'),
    BP = browser ? await import('../tests/browser-pool.mjs') : null,
    cache = openCache({ browser: () => BP?.browserVersions(), power: powerName });
  // the usual duration of runs here; until there is one, the one from the table, converted by how much slower this computer is
  for (const u of all) u.usual = cache.duration(u);
  const ratios = all
      .filter((u) => u.usual && u.s > 1)
      .map((u) => u.usual.s / u.s)
      .sort((a, b) => a - b),
    expect = (p) => all.forEach((u) => (u.waits = u.usual ? u.usual.s : u.s * p));
  expect(ratios.length ? ratios[ratios.length >> 1] : 1);
  // the longest go first, so that one long test does not wait alone at the end
  const byLength = (U) => U.sort((a, b) => b.waits - a.waits || (a.kind < b.kind ? -1 : 1));
  const sortOut = () => {
    const ot = fingerprints(),
      z = { reused: [], running: [] };
    for (const u of all) {
      const n = fresh ? { reason: 'forced' } : cache.findBy(u, ot);
      u.reason = n.reason;
      u.inputs = n.valid?.inputs;
      (n.valid ? z.reused : z.running).push(u);
    }
    byLength(z.running);
    return z;
  };

  if (ma('list')) {
    const { reused, running } = afterBuild(sortOut(), browser ? buildTask(cache).reason : null);
    byLength(running);
    if (reused.length) console.log(`reused (${reused.length}): ${names(reused)}`);
    if (running.length) console.log(`will run (${running.length}), estimate ${secondsText(estimate([], running, P))}:`);
    for (const u of running) console.log(`  ${u.kind.padEnd(24)} ${secondsText(u.waits).padStart(8)}  ${u.reason}`);
    return;
  }
  if (full && !only) await lockIt();
  const browsers = [];
  let ending = false; // when stopping, no further test may start from the queue
  const cleanUp = async () => {
    ending = true;
    const leftOver = [...childList].map((d) => new Promise((r) => d.once('close', r)));
    for (const d of childList) killAll(d);
    await Promise.race([Promise.all(leftOver), new Promise((r) => setTimeout(r, 5000).unref())]);
    await Promise.all(browsers.map(async (b) => (await b)?.close().catch(() => {})));
    fs.rmSync(TEMPORARY, { recursive: true, force: true });
  };
  for (const s of ['SIGINT', 'SIGTERM']) process.on(s, () => cleanUp().then(() => process.exit(130)));
  try {
    if (browser) await build(cache, fresh);
    const { reused, running: queueList } = sortOut(),
      results = [],
      running = new Set(),
      LOGS = 'tests/output/logs',
      total = queueList.length;
    fs.mkdirSync(LOGS, { recursive: true });
    if (reused.length) console.log(`reused (${reused.length}), no change since the last time: ${names(reused)}`);
    if (total && tier != 'unit')
      console.log(
        `${testCount(total)}${powerName == 'balanced' ? '' : `, power ${powerName}`}, at most ${P.budget} units of work at once (a browser counts as 2), estimate ${secondsText(estimate([], queueList, P))}`,
      );

    // Progress: in a terminal one line that is rewritten, elsewhere (an agent, a log) only a summary now and then, so that the output stays short
    const tty = process.stdout.isTTY,
      every = tty || ma('verbose');
    let justPassed = [],
      lastPrinted = Date.now();
    const print = (r) => {
        if (tty) process.stdout.write('\r\x1b[2K');
        console.log(r);
        lastPrinted = Date.now();
      },
      state = () => {
        const B = [...running].map((u) => ((u.uz = (Date.now() - u.from) / 1000), u)),
          slowRunning = B.sort((a, b) => b.uz - a.uz).map((u) => `${u.kind} ${Math.round(u.uz)} s`);
        return `${results.length}/${total} done, remaining about ${secondsText(estimate(B, queueList, P))}, running: ${slowRunning.slice(0, 5).join(', ')}${slowRunning.length > 5 ? ` and ${slowRunning.length - 5} more` : ''}`;
      },
      heartbeat = setInterval(() => {
        for (const u of running) {
          const uz = (Date.now() - u.from) / 1000;
          if (u.usual?.n > 1 && !u.warned && uz > 5 && uz > 2 * u.usual.s) {
            u.warned = true;
            print(`NOTE ${u.kind} already running for ${secondsText(uz)}, usual ${secondsText(u.usual.s)}`);
          }
        }
        if (!running.size) return;
        if (tty) process.stdout.write('\r\x1b[2K' + state().slice(0, (process.stdout.columns || 120) - 1));
        else if (Date.now() - lastPrinted > HEARTBEAT * 1000) {
          print(`… ${state()}${justPassed.length ? `; passed: ${names(justPassed)}` : ''}`);
          justPassed = [];
        }
      }, 1000);

    // every place for a browser test has its own Chromium: in a shared one all pages would wait for one graphics process
    const free = Array.from({ length: P.web }, (_, i) => i),
      address = async (i) => (await (browsers[i] ||= BP.chromium.launchServer({ args: BP.PREP }))).wsEndpoint();
    let error = null;
    await new Promise((finished) => {
      const one = async (u) => {
        const place = u.species == 'web' ? free.shift() : null,
          env = { LIVE_REEF_WORKERS: String(u.species == 'reef' ? cost(u, P) : 1) };
        u.from = Date.now();
        running.add(u);
        if (place !== null) env.UTES_BROWSER_WS = await address(place);
        const v = await launch([u.file, ...u.args], env);
        if (ending) return;
        running.delete(u);
        if (place !== null) free.push(place);
        const log = `${LOGS}/${u.kind.replace(/[^\w-]+/g, '_')}.txt`;
        fs.writeFileSync(log, v.out);
        Object.assign(u, { ok: v.ok, took: v.s, log });
        results.push(u);
        if (v.ok) {
          cache.recordDuration(u, v.s);
          u.uncertain = cache.save(u, v.trace, v);
          justPassed.push(u);
          if (every) print(`ok    ${u.kind} ${secondsText(v.s)}`);
        } else {
          cache.forget(u);
          print(
            `ERROR ${u.kind} ${secondsText(v.s)}\n${excerpt(v.out)}\n      whole output: ${log}\n      again: ${command(u)}`,
          );
        }
        // until the durations here are known, the estimate is corrected by what has already finished
        if (!ratios.length) {
          const h = results.filter((x) => x.s >= 2);
          if (h.length) expect(h.reduce((a, x) => a + x.took, 0) / h.reduce((a, x) => a + x.s, 0));
        }
        farther();
      };
      const farther = () => {
        if (ending) return;
        for (let i = 0; i < queueList.length; i++)
          if (fits(queueList[i], [...running], P))
            one(queueList.splice(i--, 1)[0]).catch((e) => ((error = e), finished()));
        if (results.length == total) finished();
      };
      farther();
    });
    clearInterval(heartbeat);
    if (tty) process.stdout.write('\r\x1b[2K');
    if (error) throw error;
    const bad = results.filter((u) => !u.ok),
      s = (Date.now() - startedAt) / 1000,
      slowOnes = [...results].sort((a, b) => b.took - a.took).slice(0, 5),
      uncertain = results.filter((u) => u.uncertain);
    if (total > 5) console.log(`longest: ${slowOnes.map((u) => `${u.kind} ${secondsText(u.took)}`).join(', ')}`);
    if (uncertain.length && tier != 'unit')
      console.log(`run again every time: ${uncertain.map((u) => `${u.kind} (${u.uncertain})`).join(', ')}`);
    fs.writeFileSync(
      'tests/output/result.json',
      JSON.stringify(
        {
          passed: !bad.length,
          secondsText: +s.toFixed(1),
          power: powerName,
          parts,
          reusedCount: reused.map((u) => u.kind),
          ran: results.map((u) => ({
            test: u.kind,
            ok: u.ok,
            secondsText: +u.took.toFixed(1),
            reason: u.reason,
            again: command(u),
            log: u.log,
          })),
        },
        null,
        1,
      ),
    );
    console.log(
      `${bad.length ? 'FAILED: ' + bad.map((u) => u.kind).join(', ') : 'ALL PASSED'} (${testCount(total)}${reused.length ? ` and ${reused.length} reused` : ''}, ${secondsText(s)})`,
    );
    process.exitCode = bad.length ? 1 : 0;
  } finally {
    await cleanUp();
  }
}
if (import.meta.main)
  main().catch((e) => {
    console.error(e.message);
    process.exitCode = 1;
  });
