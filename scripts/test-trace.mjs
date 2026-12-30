// Zapisuje, co test opravdu přečetl. scripts/test.mjs ho každému testu předřadí: node --import ./scripts/test-trace.mjs tests/x.mjs
// Do souboru UTES_STOPA připíše každé vlákno řádky JSON:
//   ['start']            vlákno se začalo sledovat          ['vlakno']         test založil vlákno (musí mu odpovídat jeden start)
//   ['f', cesta]         četl soubor nebo se ptal, jestli je  ['d', cesta, rek]  vypsal složku (rek: i s podsložkami)
//   ['z', cesta]         zapisoval do repozitáře              ['p', příkaz]      spustil cizí program
//   ['w']                načetl Playwright
// Zapisuje se hned při čtení, protože vlákna útesů končí násilím a na konci by už nic neřekla.
// Co s tím runner udělá, je v scripts/test-cache.mjs.
import cp from 'child_process';
import fs from 'fs';
import path from 'path';
import * as modul from 'module';
import { fileURLToPath } from 'url';
import wt from 'worker_threads';

const KAM = process.env.UTES_STOPA;
const { registerHooks, syncBuiltinESMExports } = modul; // registerHooks má Node od 22.15, starší nesleduje a nic si nepamatuje
if (KAM && registerHooks) {
  const KORE = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'),
    pripis = fs.appendFileSync,
    byly = new Set(),
    zapis = (...r) => {
      const s = JSON.stringify(r);
      if (byly.has(s) && r[0] != 'vlakno') return;
      byly.add(s);
      pripis(KAM, s + '\n');
    },
    // cesta v repozitáři, jinak null. Co je mimo (Node, Playwright, dočasné složky), hlídají verze v otisku prostředí
    uvnitr = (f) => {
      if (typeof f == 'number' || f == null) return null;
      try {
        const r = path.relative(KORE, path.resolve(f instanceof URL ? fileURLToPath(f) : String(f)));
        return r.startsWith('..') || path.isAbsolute(r) || /^(\.git|node_modules)(\/|$)/.test(r) ? null : r || '.';
      } catch (e) {
        return null;
      }
    },
    zapsano = (druh, f, ...co) => {
      const r = uvnitr(f);
      if (r !== null) zapis(druh, r, ...co);
    },
    PISE = /[wa+]/,
    jeZapis = (v) => (typeof v == 'number' ? (v & 3) != 0 : PISE.test(v || 'r')),
    obal = (o, jm, pred) => {
      const p = o[jm];
      if (typeof p != 'function') return;
      const n = function (...a) {
        pred(...a);
        return p.apply(this, a);
      };
      // zachová i to, co na funkci visí (fs.realpath.native, util.promisify.custom u child_process)
      Object.defineProperties(n, Object.getOwnPropertyDescriptors(p));
      o[jm] = n;
    };

  zapis('start', wt.threadId);
  for (const o of [fs, fs.promises]) {
    const S = o == fs ? ['', 'Sync'] : [''];
    for (const s of S) {
      for (const j of ['readFile', 'stat', 'lstat', 'access', 'exists', 'realpath', 'readlink']) obal(o, j + s, (f) => zapsano('f', f));
      for (const j of ['readdir', 'opendir']) obal(o, j + s, (f, v) => zapsano('d', f, !!v?.recursive));
      for (const j of ['writeFile', 'appendFile', 'mkdir', 'rm', 'rmdir', 'unlink', 'truncate', 'utimes', 'chmod', 'mkdtemp']) obal(o, j + s, (f) => zapsano('z', f));
      for (const j of ['copyFile', 'cp', 'rename', 'link', 'symlink'])
        obal(o, j + s, (a, b) => {
          zapsano(j == 'cp' ? 'd' : 'f', a, ...(j == 'cp' ? [true] : []));
          zapsano('z', b);
          if (j == 'rename') zapsano('z', a);
        });
      obal(o, 'open' + s, (f, v) => zapsano(jeZapis(typeof v == 'function' ? 'r' : v) ? 'z' : 'f', f));
      for (const j of ['glob']) obal(o, j + s, () => zapis('p', 'fs.glob')); // neumíme rozepsat na složky, takže nejisté
    }
  }
  obal(fs, 'createReadStream', (f) => zapsano('f', f));
  obal(fs, 'createWriteStream', (f) => zapsano('z', f));
  for (const j of ['spawn', 'spawnSync', 'execFile', 'execFileSync', 'fork'])
    obal(cp, j, (p, a) => zapis('p', [p, ...(Array.isArray(a) ? a : [])].join(' ').slice(0, 200)));
  for (const j of ['exec', 'execSync']) obal(cp, j, (p) => zapis('p', String(p).slice(0, 200)));
  const { Worker } = wt;
  wt.Worker = class extends Worker {
    constructor(...a) {
      zapis('vlakno');
      super(...a);
    }
  };
  syncBuiltinESMExports();
  registerHooks({
    load(url, kontext, dal) {
      if (url.startsWith('file:')) {
        zapsano('f', new URL(url.split(/[?#]/)[0]));
        if (/\/node_modules\/playwright(-core)?\//.test(url)) zapis('w');
      }
      return dal(url, kontext);
    },
  });
}
