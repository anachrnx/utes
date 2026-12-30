// Records what a test really read. scripts/test.mjs puts it before every test: node --import ./scripts/test-trace.mjs tests/x.mjs
// Every thread appends JSON lines to the file UTES_TRACE:
//   ['start']            tracing of the thread began         ['thread']         the test created a thread (one start has to match it)
//   ['f', path]          read a file or asked if it exists   ['d', path, rec]   listed a folder (rec: with subfolders)
//   ['z', path]          wrote into the repository           ['p', command]     started a foreign program
//   ['w']                loaded Playwright
// It writes right when reading, because the threads of reefs end by force and could not say anything at the end.
// What the runner does with it is in scripts/test-cache.mjs.
import cp from 'child_process';
import fs from 'fs';
import path from 'path';
import * as moduleUrl from 'module';
import { fileURLToPath } from 'url';
import wt from 'worker_threads';

const TARGET = process.env.UTES_TRACE;
const { registerHooks, syncBuiltinESMExports } = moduleUrl; // Node has registerHooks since 22.15, an older one does not trace and remembers nothing
if (TARGET && registerHooks) {
  const REPO_ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'),
    append = fs.appendFileSync,
    seen = new Set(),
    write = (...r) => {
      const s = JSON.stringify(r);
      if (seen.has(s) && r[0] != 'thread') return;
      seen.add(s);
      append(TARGET, s + '\n');
    },
    // a path in the repository, otherwise null. What is outside (Node, Playwright, temporary folders) is covered by the versions in the fingerprint of the environment
    inside = (f) => {
      if (typeof f == 'number' || f == null) return null;
      try {
        const r = path.relative(REPO_ROOT, path.resolve(f instanceof URL ? fileURLToPath(f) : String(f)));
        return r.startsWith('..') || path.isAbsolute(r) || /^(\.git|node_modules)(\/|$)/.test(r) ? null : r || '.';
      } catch (e) {
        return null;
      }
    },
    written = (type, f, ...rest) => {
      const r = inside(f);
      if (r !== null) write(type, r, ...rest);
    },
    WRITES = /[wa+]/,
    isWrite = (v) => (typeof v == 'number' ? (v & 3) != 0 : WRITES.test(v || 'r')),
    wrap = (o, fnName, before) => {
      const p = o[fnName];
      if (typeof p != 'function') return;
      const n = function (...a) {
        before(...a);
        return p.apply(this, a);
      };
      // keeps also what hangs on the function (fs.realpath.native, util.promisify.custom in child_process)
      Object.defineProperties(n, Object.getOwnPropertyDescriptors(p));
      o[fnName] = n;
    };

  write('start', wt.threadId);
  for (const o of [fs, fs.promises]) {
    const S = o == fs ? ['', 'Sync'] : [''];
    for (const s of S) {
      for (const j of ['readFile', 'stat', 'lstat', 'access', 'exists', 'realpath', 'readlink'])
        wrap(o, j + s, (f) => written('f', f));
      for (const j of ['readdir', 'opendir']) wrap(o, j + s, (f, v) => written('d', f, !!v?.recursive));
      for (const j of [
        'writeFile',
        'appendFile',
        'mkdir',
        'rm',
        'rmdir',
        'unlink',
        'truncate',
        'utimes',
        'chmod',
        'mkdtemp',
      ])
        wrap(o, j + s, (f) => written('z', f));
      for (const j of ['copyFile', 'cp', 'rename', 'link', 'symlink'])
        wrap(o, j + s, (a, b) => {
          written(j == 'cp' ? 'd' : 'f', a, ...(j == 'cp' ? [true] : []));
          written('z', b);
          if (j == 'rename') written('z', a);
        });
      wrap(o, 'open' + s, (f, v) => written(isWrite(typeof v == 'function' ? 'r' : v) ? 'z' : 'f', f));
      for (const j of ['glob']) wrap(o, j + s, () => write('p', 'fs.glob')); // we cannot break it down into folders, so uncertain
    }
  }
  wrap(fs, 'createReadStream', (f) => written('f', f));
  wrap(fs, 'createWriteStream', (f) => written('z', f));
  for (const j of ['spawn', 'spawnSync', 'execFile', 'execFileSync', 'fork'])
    wrap(cp, j, (p, a) => write('p', [p, ...(Array.isArray(a) ? a : [])].join(' ').slice(0, 200)));
  for (const j of ['exec', 'execSync']) wrap(cp, j, (p) => write('p', String(p).slice(0, 200)));
  const { Worker } = wt;
  wt.Worker = class extends Worker {
    constructor(...a) {
      write('thread');
      super(...a);
    }
  };
  syncBuiltinESMExports();
  registerHooks({
    load(url, context, nextLoad) {
      if (url.startsWith('file:')) {
        written('f', new URL(url.split(/[?#]/)[0]));
        if (/\/node_modules\/playwright(-core)?\//.test(url)) write('w');
      }
      return nextLoad(url, context);
    },
  });
}
