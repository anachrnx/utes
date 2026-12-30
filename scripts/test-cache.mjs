// Cache of test results: what passed and has had no change since then does not have to run again.
//
// What a test reads is not written by hand. scripts/test-trace.mjs records it during the run and here it becomes an entry: every file read,
// every folder listed and every file the test looked for and did not find, with a fingerprint of the content. The result is valid as long as all fingerprints match.
// Principles:
//   - only what passed is saved; when the same thing fails later, the entry disappears
//   - what we are not sure about is not saved and the test runs every time: it starts a foreign program, writes into the repository, created a thread
//     that was not traced, or one of its inputs changed while it was running
//   - an environment variable that is set and that the test reads (PHOTOS, BAKE, UTES_SOFTWARE…) turns the cache off for that test
//   - the versions of Node and the browsers, the system, the runner and the arguments of the test are a part of the entry
// The entries are in the shared folder of git (.git/utes-tests), so all worktrees share them. The content is compared, not the time or the branch,
// so a result from one worktree is valid in another exactly when the same files are there.
import { execFileSync } from 'child_process';
import { createHash } from 'crypto';
import fs from 'fs';
import os from 'os';
import path from 'path';

const VERSION = 1, // goes up when the meaning of an entry changes
  KEEP = 30, // entries per test: a few branches and returns to them
  VALID_FOR = 14 * 864e5; // ms; if something depended on the date or on what cannot be recognised, it shows in two weeks at the latest
export const TRACE = 'scripts/test-trace.mjs';
// The build is checked by its content, not by the sources. The commit in the menu is the only thing that changes in it without a change of the sources, and no test depends on it.
export const BUILT = /^(utes-web\.html|web(\/.*)?)$/;
const COMMIT = /"commit":"[0-9a-f]*"/g;
// the tests' own outputs
const OUTPUT = /^tests\/output(\/|$)/;
// Programs that do not change the result: the commit for the menu, the search for Playwright and the browser, whose version is in the fingerprint of the environment
const PROGRAMS = [
  /^git rev-parse --short HEAD$/,
  /^npm root -g$/,
  /(chrom|headless_shell|webkit|pw_run|playwright)[^ ]*( |$)/i,
];
// the runner itself sets these variables
const INTERNAL = new Set(['UTES_BROWSER_WS', 'LIVE_REEF_WORKERS', 'UTES_TRACE']);

const sha = (...x) => {
  const h = createHash('sha256');
  for (const d of x) h.update(d);
  return h.digest('hex').slice(0, 24);
};

// Fingerprints of files at one moment. A new one is made at every check so that nothing is compared with old content.
export function fingerprints(root = '.') {
  const known = new Map();
  const compute = (type, f, recursive) => {
    const entire = path.join(root, f);
    let s;
    try {
      s = fs.statSync(entire);
    } catch (e) {
      return 'missing';
    }
    if (type == 'd') {
      if (!s.isDirectory()) return 'not a folder';
      // outputs of tests do not belong in the listing, they appear by themselves
      const j = fs
        .readdirSync(entire, { recursive: recursive, withFileTypes: true })
        .map((e) => path.relative(root, path.join(e.parentPath ?? e.path, e.name)) + (e.isDirectory() ? '/' : ''))
        .filter((e) => !OUTPUT.test(e))
        .sort();
      return sha(j.join('\n'));
    }
    if (s.isDirectory()) return 'folder';
    const content = fs.readFileSync(entire);
    return BUILT.test(f) && f.endsWith('.html') ? sha(content.toString('latin1').replace(COMMIT, '')) : sha(content);
  };
  return (key) => {
    if (!known.has(key)) {
      const [type, f, recursive] = key.split('|');
      known.set(key, compute(type, f, !!recursive));
    }
    return known.get(key);
  };
}

// From the lines of the trace: { inputs: [keys], variables: [names], playwright } or { uncertain: 'reason' }
export function inputsFromTrace(text, task, { mayWrite = null, root = '.' } = {}) {
  const r = text
      .split('\n')
      .filter(Boolean)
      .map((x) => JSON.parse(x)),
    count = (d) => r.filter((x) => x[0] == d).length;
  if (!count('start')) return { uncertain: 'reading was not traced' };
  if (count('start') < count('thread') + 1) return { uncertain: 'some thread was not traced' };
  const foreign = r.find(
    (x) => x[0] == 'p' && !PROGRAMS.some((p) => p.test(x[1].split(' ')[0].includes('/') ? x[1].split(' ')[0] : x[1])),
  );
  if (foreign) return { uncertain: 'starts ' + path.basename(foreign[1].split(' ')[0]) };
  const wrote = r.find((x) => x[0] == 'z' && !OUTPUT.test(x[1]) && !mayWrite?.test(x[1]));
  if (wrote) return { uncertain: 'writes to ' + wrote[1] };
  const readBy = r.filter((x) => (x[0] == 'f' || x[0] == 'd') && !OUTPUT.test(x[1]) && !mayWrite?.test(x[1]));
  if (!readBy.some((x) => x[1] == task)) return { uncertain: 'reading was not traced' };
  const variables = new Set();
  for (const [, f] of readBy)
    if (/\.m?js$/.test(f) && !BUILT.test(f) && fs.existsSync(path.join(root, f)))
      for (const m of fs
        .readFileSync(path.join(root, f), 'utf8')
        .matchAll(/process\.env(?:\.(\w+)|\[['"](\w+)['"]\])/g))
        variables.add(m[1] || m[2]);
  return {
    inputs: [...new Set(readBy.map(([d, f, recursive]) => (recursive ? `${d}|${f}|rec` : `${d}|${f}`)))].sort(),
    variables: [...variables].filter((p) => !INTERNAL.has(p)).sort(),
    playwright: count('w') > 0,
  };
}

// Has any input changed since the moment `from` (ms)? Then we do not know which version the test saw.
// For a file that is not there now the nearest folder above it decides: if it had disappeared during the run, the folder would have changed.
const changedSince = (inputs, from, root) =>
  inputs.find((k) => {
    for (let f = path.join(root, k.split('|')[1]); ; f = path.dirname(f))
      try {
        return fs.statSync(f).ctimeMs >= from;
      } catch (e) {
        if (path.dirname(f) == f) return true;
      }
  });

const writeEntry = (f, data) => {
  // a rename happens at once, so another worktree never reads half of a file
  fs.mkdirSync(path.dirname(f), { recursive: true });
  const t = `${f}.${process.pid}`;
  fs.writeFileSync(t, JSON.stringify(data));
  fs.renameSync(t, f);
};
const readEntry = (f) => {
  try {
    return JSON.parse(fs.readFileSync(f, 'utf8'));
  } catch (e) {
    return null;
  }
};

export const cacheFolder = (root = '.') => {
  if (process.env.UTES_TESTS) return path.resolve(process.env.UTES_TESTS);
  try {
    const g = execFileSync('git', ['rev-parse', '--git-common-dir'], {
      cwd: root,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    }).trim();
    return path.resolve(root, g, 'utes-tests');
  } catch (e) {
    return null; // without git nothing is remembered
  }
};

// task: { kind: 'film-full 2/5', file: 'tests/film-full.mjs', args: ['--part=2/5'] }
// browser(): fingerprint of Playwright and the browsers, found out only for tests that need it
export function openCache({ root = '.', folder = cacheFolder(root), browser = () => null, power = '' } = {}) {
  const runner = ['scripts/test.mjs', 'scripts/test-cache.mjs', TRACE].map((f) => fs.readFileSync(path.join(root, f))),
    environment = {
      version: VERSION,
      node: process.version,
      machine: [process.platform, process.arch, os.release()].join(' '),
      language: [
        Intl.DateTimeFormat().resolvedOptions().timeZone,
        process.env.LANG,
        process.env.LC_ALL,
        process.env.NODE_OPTIONS,
      ].join('|'),
      runner: sha(...runner),
    };
  let browserFingerprint;
  const browserPrint = () => (browserFingerprint ??= browser() || ''), // empty: we do not know, so nothing is valid
    folderOf = (u) => path.join(folder, 'results', u.kind.replace(/[^\w-]+/g, '_')),
    entries = (u) => {
      try {
        return fs
          .readdirSync(folderOf(u))
          .filter((f) => f.endsWith('.json'))
          .map((f) => ({ f: path.join(folderOf(u), f), ...readEntry(path.join(folderOf(u), f)) }))
          .filter((z) => z.inputs)
          .sort((a, b) => b.when - a.when);
      } catch (e) {
        return [];
      }
    },
    sameTask = (z, u) => JSON.stringify([z.file, z.args]) == JSON.stringify([u.file, u.args || []]);
  // why the entry is not valid now, or null
  const reason = (z, ot) => {
    for (const k of Object.keys(environment))
      if (z.environment?.[k] !== environment[k])
        return k == 'runner' ? 'the test runner has changed' : `different environment (${k})`;
    if (Date.now() - z.when > VALID_FOR) return 'the result is older than two weeks';
    const p = z.variables.find((p) => process.env[p] !== undefined);
    if (p) return `a variable is set: ${p}`;
    if (z.playwright && (!browserPrint() || z.browser !== browserPrint())) return 'different browser';
    const changed = Object.keys(z.inputs).filter((k) => ot(k) !== z.inputs[k]);
    if (!changed.length) return null;
    // first what somebody really changed, not the build that came out of it
    const f = (changed.find((k) => !BUILT.test(k.split('|')[1])) || changed[0]).split('|')[1];
    return `change in ${f}${changed.length > 1 ? ` and ${changed.length - 1} more` : ''}`;
  };
  return {
    folder,
    // { valid: entry } or { reason: 'why it has to run' }
    findBy(u, ot = fingerprints(root)) {
      if (!folder) return { reason: 'without git there is nowhere to save the results' };
      const Z = entries(u).filter((z) => sameTask(z, u));
      if (!Z.length) return { reason: readEntry(path.join(folderOf(u), 'uncertain'))?.reason || 'has not passed yet' };
      const P = Z.map((z) => reason(z, ot)),
        i = P.indexOf(null);
      return i >= 0 ? { valid: Z[i] } : { reason: P[0] };
    },
    // saves a successful run; returns the reason why it was not possible, or null. from = when the test started (Date.now())
    save(u, trace, { from, s, extra = {}, mayWrite } = {}) {
      if (!folder) return 'without git';
      const v = inputsFromTrace(trace, u.file, { mayWrite, root }),
        uncertain =
          v.uncertain ||
          (v.playwright && !browserPrint() ? 'the browser version was not found out' : null) ||
          v.variables.filter((p) => process.env[p] !== undefined).map((p) => `a variable is set: ${p}`)[0] ||
          (changedSince(v.inputs, from, root)
            ? `${changedSince(v.inputs, from, root).split('|')[1]} changed while the test was running`
            : null);
      if (uncertain) {
        writeEntry(path.join(folderOf(u), 'uncertain'), { reason: uncertain });
        return uncertain;
      }
      const ot = fingerprints(root),
        z = {
          file: u.file,
          args: u.args || [],
          environment,
          browser: v.playwright ? browserPrint() : null,
          playwright: v.playwright,
          variables: v.variables,
          inputs: Object.fromEntries(v.inputs.map((k) => [k, ot(k)])),
          ...extra,
        },
        id = sha(JSON.stringify(z));
      writeEntry(path.join(folderOf(u), id + '.json'), { when: Date.now(), s, ...z });
      for (const old of entries(u).slice(KEEP)) fs.rmSync(old.f, { force: true });
      return null;
    },
    // the same thing has failed now, the earlier success is not valid
    forget(u, ot = fingerprints(root)) {
      if (folder)
        for (const z of entries(u)) if (sameTask(z, u) && reason(z, ot) === null) fs.rmSync(z.f, { force: true });
    },
    // usual duration: the median of the last runs on this computer at the same power
    duration(u) {
      const d = (folder && readEntry(path.join(folder, 'durations', u.kind.replace(/[^\w-]+/g, '_') + '.json'))) || [],
        mine = d.filter((x) => x.power == power).map((x) => x.s);
      return mine.length ? { s: [...mine].sort((a, b) => a - b)[mine.length >> 1], n: mine.length } : null;
    },
    recordDuration(u, s) {
      if (!folder) return;
      const f = path.join(folder, 'durations', u.kind.replace(/[^\w-]+/g, '_') + '.json');
      writeEntry(f, [...(readEntry(f) || []), { s: +s.toFixed(1), power }].slice(-15));
    },
  };
}
