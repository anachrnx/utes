// Tests in four tiers. A single shared budget controls how many run at once, so reef threads do not multiply with the number of tests.
//   npm run test:unit                    tier 0: only Node, no browser and no build, under 3 s. Runs on GitHub too
//   npm test                             tier 1: tier 0 and the tests of the parts of the game that git diff against main touches
//   npm test -- --section=life,film      the same for the listed parts; --long adds the tests longer than 40 s
//   npm run test:full                    tier 2: everything, before a release
//   node scripts/test.mjs --only=picking,sound      only the listed tests
// Options: --power=auto|quiet|balanced|turbo (auto: quiet on battery, balanced when plugged in), --list only prints what would run.
// Tier 3 is the reef in your hand: #lab= in the browser, the simulator (npm run sim:check) and a real phone.
import { spawn, execFileSync } from 'child_process';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { fileURLToPath } from 'url';
const REPO_ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
process.chdir(REPO_ROOT);

// kind: node = processor only; reef = threads with a reef (tests/live-reef.mjs); web = browser.
// s = how many seconds it takes on an Apple M5 Pro in balanced mode, the longest go first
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
  // reef in Node
  ecosystem: T('reef', 130, ['life']),
  'stuck-fish': T('reef', 115, ['life']),
  'rare-events': T('reef', 20, ['life']),
  director: T('reef', 37, ['film']),
  'film-all-shots': T('reef', 11, ['film', 'life']),
  'film-full': T('reef', 420, ['film']),
  'big-fish': T('web', 22, ['film', 'life']),
  'manta-fish': T('web', 9, ['film', 'life']),
  narrator: T('web', 19, ['film', 'ui']),
  'film-transitions': T('reef', 20, ['film']),
  lenses: T('node', 2, ['camera', 'life']),
  timeline: T('reef', 2, ['ui', 'life']),
  research: T('node', 4, ['ui']),
  // browser
  'compare-renderers': T('web', 24, ['render'], { args: ['--smoke'] }),
  'webgl-fallback': T('web', 7, ['render']),
  'change-while-loading': T('web', 3, ['render', 'ui']),
  'webgpu-pipelines': T('web', 9, ['render', 'perf']),
  'still-after-scroll': T('web', 4, ['render', 'camera']),
  'under-surface': T('web', 3, ['render']),
  'free-camera': T('web', 55, ['camera']),
  'camera-angles': T('web', 60, ['camera', 'render']),
  picking: T('web', 17, ['camera']),
  'film-frame': T('web', 45, ['film']),
  'film-hard-cut': T('web', 194, ['film']),
  'creature-card': T('web', 107, ['ui']),
  english: T('web', 76, ['ui']),
  sound: T('web', 23, ['ui']),
  'webkit-viewports': T('web', 3, ['ui']),
  'lab-browser': T('web', 17, ['life', 'perf']),
  'history-cost': T('web', 200, ['perf', 'life']), // measures the cost of history, to be checked by eye
  'frame-parts': T('web', 62, ['perf']),
};
// new files in tests/ run even without an entry here, but only in tier 2
const HELPERS = new Set(['live-reef', 'browser-pool', 'repro', 'stuck-probe']);
for (const f of fs.readdirSync('tests').filter((f) => f.endsWith('.mjs'))) {
  const j = f.slice(0, -4);
  if (TESTS[j] || HELPERS.has(j)) continue;
  const s = fs.readFileSync('tests/' + f, 'utf8');
  TESTS[j] = T(/chromium|webkit/.test(s) ? 'web' : /live-reef/.test(s) ? 'reef' : 'node', 30);
}

export const PARTS = ['life', 'render', 'camera', 'film', 'ui', 'perf'];
// which file belongs to which part; the first match counts. What is not found has no tests of its own (documentation, infra)
const MAP = [
  [/^src\/(director|film-|narrator)|^data\/(film-scripts|narration)|^docs\/film\/shots|^scripts\/(narration|validate)/, ['film']],
  [/^src\/(webgpu|glsl|gl\b|generated|materials|postprocess|light|render-targets|shadows|tiles|scheduler|edge-color|frame\.|sky|above-water|whole-reef)/, ['render']],
  [/^src\/(fish|anemone|corals|coral-spawning|plankton|jellyfish|hazards|moray|turtle|manta)\.js/, ['life', 'render']],
  [/^src\/(life|needs|fish-movement|collisions|critters|predator|reef-behaviors|visitors|rare-events|ecosystem|disturbances|random|lab)|^data\/.*\.(bin|json)|^tests\/lab\//, ['life']],
  [/^src\/(camera|free-camera|lenses|picking|viewport)/, ['camera']],
  [/^src\/(performance-overlay|frame-parts|pipeline-diag|saving-mode)/, ['perf']],
  [/^src\/(texts|layout|menu|panel|research|timeline|atlas|creature-card|loader|loading-screen|sound|music|unpack)|^TERMS\.|^scripts\/(texts|about|loading-screen)/, ['ui']],
  [/^src\/core\.js/, ['life', 'render', 'camera']],
  [/^scripts\/(build|pack|assets|presets)|^data\/.*\.jpg/, ['render', 'ui']],
  [/^src\//, PARTS],
];
export const fileParts = (f) => (MAP.find(([r]) => r.test(f)) || [, []])[1];

// tests that load one of the changed files directly or through another shared file
export function dependent(fileList) {
  const source = Object.fromEntries([...Object.keys(TESTS), ...HELPERS].map((j) => [j, fs.existsSync(`tests/${j}.mjs`) ? fs.readFileSync(`tests/${j}.mjs`, 'utf8') : ''])),
    all = new Set(fileList.map((f) => (f.match(/^tests\/([\w-]+)\.mjs$/) || [])[1]).filter((j) => HELPERS.has(j)));
  for (const p of all) for (const j in source) if (source[j].includes(`./${p}.mjs`)) all.add(j); // a Set may grow while it is being walked through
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
  const basis = ['origin/main', 'main'].map((v) => output('git', ['merge-base', 'HEAD', v]).trim()).find(Boolean) || 'HEAD';
  return [
    ...new Set(
      [output('git', ['diff', '--name-only', basis]), output('git', ['ls-files', '--others', '--exclude-standard'])].join('\n').split('\n').filter(Boolean),
    ),
  ];
}

// how many units of work may run at once: a Node test 1, a reef as many as it gets threads, a browser 2
const CORES = os.availableParallelism(),
  POWER = {
    quiet: { budget: Math.min(3, CORES), web: 1, reef: 2 },
    balanced: { budget: Math.max(2, Math.min(8, Math.floor(CORES / 2))), web: 2, reef: 4 },
    turbo: { budget: Math.max(2, CORES - 2), web: 3, reef: 6 },
  };
export const powerFrom = (v) => {
  if (POWER[v]) return v;
  if (v != 'auto') throw Error('unknown --power=' + v);
  return process.platform == 'darwin' && /Battery Power/.test(output('pmset', ['-g', 'batt'])) ? 'quiet' : 'balanced';
};

const LONG_MS = 40; // s
const LIMIT = 15; // minutes for one test, even on a computer that is busy with something else
const childList = new Set();
const killAll = (d) => {
  try {
    process.kill(-d.pid, 'SIGKILL'); // with grandchildren too, such as a browser
  } catch (e) {}
};
function launch(kind, t, env) {
  return new Promise((ok) => {
    const startedAt = Date.now(),
      d = spawn(process.execPath, ['tests/' + kind + '.mjs', ...(t.args || [])], { env: { ...process.env, ...env }, detached: true });
    let out = '',
      inTime = true;
    childList.add(d);
    for (const p of [d.stdout, d.stderr]) p.on('data', (x) => (out += x));
    const ending = setTimeout(() => ((inTime = false), killAll(d)), LIMIT * 60000);
    d.on('close', (code) => {
      clearTimeout(ending);
      childList.delete(d);
      ok({ kind, ok: code === 0, s: (Date.now() - startedAt) / 1000, out: inTime ? out : out + '\ndid not finish within ' + LIMIT + ' minutes' });
    });
  });
}

// web/ and utes-web.html older than the sources are rebuilt before the browser tests
function assemble() {
  const best = (d) => Math.max(...fs.readdirSync(d, { withFileTypes: true }).map((e) => (e.isDirectory() ? best(path.join(d, e.name)) : fs.statSync(path.join(d, e.name)).mtimeMs)));
  const sources = Math.max(...['src', 'data', 'scripts', 'icons'].map(best), ...['package.json', 'CHANGELOG.md', 'TERMS.cs.md', 'TERMS.en.md', 'docs/film/shots.json'].filter(fs.existsSync).map((f) => fs.statSync(f).mtimeMs));
  if (['utes-web.html', 'web/index.html'].every((f) => fs.existsSync(f) && fs.statSync(f).mtimeMs > sources)) return;
  const startedAt = Date.now();
  execFileSync('npm', ['run', '--silent', 'build'], { stdio: ['ignore', 'ignore', 'inherit'] });
  console.log(`built in ${((Date.now() - startedAt) / 1000).toFixed(1)} s`);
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
  for (let told = false; ; ) {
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

async function main() {
  const A = process.argv.slice(2),
    value = (k) => (A.find((a) => a.startsWith(`--${k}=`)) || '').split('=')[1],
    resolutionLevel = A.find((a) => ['unit', 'changed', 'full'].includes(a)) || 'changed',
    only = value('only'),
    startedAt = Date.now();
  let parts = [],
    pick = Object.keys(TESTS).filter((j) => TESTS[j].species == 'unit');
  if (only) {
    pick = only.split(',');
    const absent = pick.filter((j) => !TESTS[j]);
    if (absent.length) throw Error('there is no such test: ' + absent);
  } else if (resolutionLevel == 'full') {
    pick = Object.keys(TESTS);
    TESTS['compare-renderers'].args = ['--full'];
    TESTS['compare-renderers'].s = 229;
  } else if (resolutionLevel == 'changed') {
    const fileList = changed();
    parts = value('section') ? value('section').split(',') : PARTS.filter((c) => fileList.some((f) => fileParts(f).includes(c)));
    const wrong = parts.filter((c) => !PARTS.includes(c));
    if (wrong.length) throw Error(`unknown section ${wrong}, there are: ${PARTS}`);
    // what takes longer than LONG_MS waits for the full suite, so that npm test is done in half a minute; --long adds it
    // a changed shared file (tests/browser-pool.mjs…) belongs to all tests that use it
    const usedBy = value('section') ? new Set() : dependent(fileList),
      belongs = Object.keys(TESTS).filter((j) => TESTS[j].species != 'unit' && (usedBy.has(j) || TESTS[j].parts.some((c) => parts.includes(c))));
    pick.push(...belongs.filter((j) => TESTS[j].s <= LONG_MS || A.includes('--long')));
    // only tests that changed
    for (const f of value('section') ? [] : fileList) {
      const j = (f.match(/^tests\/([\w-]+)\.mjs$/) || [])[1];
      if (TESTS[j]) pick.push(j);
    }
    if (fileList.some((f) => /^src\/(webgpu|glsl-to-wgsl)\.js$/.test(f)) && parts.includes('render')) TESTS['compare-renderers'].args = ['--full'];
    pick = [...new Set(pick)];
    console.log(`sections: ${parts.join(', ') || 'none, tier 0 is enough'}`);
    const remaining = belongs.filter((j) => !pick.includes(j));
    if (remaining.length) console.log(`left for the full suite: ${remaining.join(', ')}`);
  }
  if (A.includes('--list')) return console.log(pick.join('\n'));

  const powerName = powerFrom(value('power') || 'auto'),
    P = resolutionLevel == 'unit' && !only ? { budget: Math.max(2, Math.min(8, CORES)), web: 0, reef: 1 } : POWER[powerName],
    browser = pick.some((j) => TESTS[j].species == 'web'),
    env = {};
  if (resolutionLevel == 'full' && !only) await lockIt();
  let pool = null,
    isEnding = false; // when stopping, no further test may start from the queue
  const cleanUp = async () => {
    isEnding = true;
    const leftOver = [...childList].map((d) => new Promise((r) => d.once('close', r)));
    for (const d of childList) killAll(d);
    await Promise.race([Promise.all(leftOver), new Promise((r) => setTimeout(r, 5000).unref())]);
    await pool?.close().catch(() => {});
  };
  for (const s of ['SIGINT', 'SIGTERM']) process.on(s, () => cleanUp().then(() => process.exit(130)));
  try {
    if (browser) {
      assemble();
      const { chromium, PREP } = await import('../tests/browser-pool.mjs');
      pool = await chromium.launchServer({ args: PREP });
      env.UTES_BROWSER_WS = pool.wsEndpoint();
    }
    if (resolutionLevel != 'unit') console.log(`${pick.length} tests, power ${powerName}: at most ${P.budget} units and ${P.web} browser tests at once`);
    const cost = (t) => Math.min(P.budget, t.species == 'web' ? 2 : t.species == 'reef' ? P.reef : 1),
      queueList = [...pick].sort((a, b) => TESTS[b].s - TESTS[a].s),
      resultVec = [];
    let free = P.budget,
      webCount = 0;
    await new Promise((finished) => {
      const farther = () => {
        if (isEnding) return;
        for (let i = 0; i < queueList.length; i++) {
          const j = queueList[i],
            t = TESTS[j],
            c = cost(t);
          if (c > free || (t.species == 'web' && webCount >= P.web)) continue;
          queueList.splice(i--, 1);
          free -= c;
          if (t.species == 'web') webCount++;
          launch(j, t, { ...env, LIVE_REEF_WORKERS: String(t.species == 'reef' ? c : 1) }).then((v) => {
            if (isEnding) return;
            free += c;
            if (t.species == 'web') webCount--;
            resultVec.push(v);
            console.log(`${v.ok ? 'ok   ' : 'ERROR'} ${j} ${v.s.toFixed(1)} s`);
            if (!v.ok) console.log(v.out.trim().split('\n').slice(-15).map((r) => '      ' + r.slice(0, 260)).join('\n'));
            farther();
          });
        }
        if (resultVec.length == pick.length) finished();
      };
      farther();
    });
    const bad = resultVec.filter((v) => !v.ok).map((v) => v.kind);
    console.log(`${bad.length ? 'FAILED: ' + bad.join(', ') : 'ALL PASSED'} (${resultVec.length} tests, ${((Date.now() - startedAt) / 1000).toFixed(1)} s)`);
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
