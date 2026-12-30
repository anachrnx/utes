// Testy ve čtyřech stupních. Souběh hlídá jediný společný rozpočet, takže se vlákna útesů nenásobí s počtem testů.
//   npm run test:unit                    stupeň 0: jen Node, bez prohlížeče a bez sestavení, do 3 s. Běží i na GitHubu
//   npm test                             stupeň 1: stupeň 0 a testy částí hry, které změnil git diff proti main
//   npm run test:full                    stupeň 2: všechno a vždy znovu, před vydáním
// Volby (za --, třeba npm test -- --list):
//   --list                 nic nespustí, jen vypíše, co by běželo a proč, co se převezme a jak dlouho to potrvá
//   --section=life,film    testy vyjmenovaných částí místo těch podle gitu
//   --only=picking,sound   jen vyjmenované testy
//   --jen=lišta            s jedním --only: jen případy s tímhle v názvu (tests/pripady.mjs)
//   --long                 i testy delší než 40 s
//   --fresh                nic nepřevzít a všechno pustit znovu;  --reuse  dovolí převzít i u test:full
//   --power=auto|quiet|balanced|turbo      kolik smí běžet najednou (auto: na baterii quiet, ze zásuvky balanced a celá sada turbo)
//   --verbose              každý hotový test na vlastní řádek i tam, kde výstup nečte člověk
// Co prošlo a od té doby se tomu nezměnil žádný vstup, se převezme z paměti (scripts/test-cache.mjs). Chyba se vypíše hned, celý výstup
// každého testu je v tests/output/logy/ a souhrn pro stroje v tests/output/vysledek.json.
// Stupeň 3 je útes v ruce: #lab= v prohlížeči, simulátor (npm run sim:check) a skutečný telefon.
import { spawn, execFileSync } from 'child_process';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { fileURLToPath, pathToFileURL } from 'url';
import { otisky, pamet, SESTAVENE, STOPA } from './test-cache.mjs';
const KORE = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
process.chdir(KORE);

// druh: node = jedno jádro, i s jedním útesem; utes = několik vláken s útesy (tests/live-reef.mjs); web = prohlížeč.
// s = kolik vteřin trvá celý na Apple M5 Pro v režimu balanced; než se naměří zdejší doba, řídí se podle něj pořadí a odhad.
// dilu = na kolik nezávislých dílů se rozdělí (tests/pripady.mjs); full = čím se liší v celé sadě;
// dlouhy = počká na celou sadu, i když by se do npm test vešel
const T = (druh, s, casti = [], o = {}) => ({ druh, s, casti, ...o });
export const TESTY = {
  // stupeň 0
  texts: T('unit', 1),
  narace: T('unit', 1),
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
  // útes v Node
  ecosystem: T('utes', 130, ['life']),
  'stuck-fish': T('utes', 115, ['life']),
  'history-same': T('utes', 25, ['life'], { dlouhy: true }),
  'rare-events': T('utes', 20, ['life']),
  continuity: T('utes', 9, ['life', 'ui']),
  director: T('utes', 37, ['film']),
  'film-all-shots': T('node', 11, ['film', 'life']),
  'film-full': T('utes', 420, ['film'], { dilu: 5 }),
  'big-fish': T('web', 22, ['film', 'life'], { dilu: 2 }),
  'manta-fish': T('web', 9, ['film', 'life']),
  narrator: T('web', 19, ['film', 'ui']),
  namluvit: T('web', 12, ['film'], { dlouhy: true }),
  'film-transitions': T('utes', 20, ['film']),
  lenses: T('node', 2, ['camera', 'life']),
  timeline: T('utes', 2, ['ui', 'life']),
  research: T('node', 4, ['ui']),
  // prohlížeč
  'compare-renderers': T('web', 24, ['render'], { args: ['--smoke'], dilu: 2, full: { args: ['--full'], s: 229, dilu: 8 } }),
  'webgl-fallback': T('web', 7, ['render']),
  'change-while-loading': T('web', 3, ['render', 'ui']),
  'webgpu-pipelines': T('web', 9, ['render', 'perf']),
  'still-after-scroll': T('web', 4, ['render', 'camera']),
  'under-surface': T('web', 3, ['render']),
  'turn-fill': T('web', 12, ['render', 'camera']),
  'free-camera': T('web', 55, ['camera']),
  'camera-angles': T('web', 60, ['camera', 'render']),
  navigation: T('utes', 12, ['camera']),
  picking: T('web', 17, ['camera']),
  'zoom-in': T('web', 30, ['camera']),
  'film-frame': T('web', 45, ['film'], { dilu: 3 }),
  'film-hard-cut': T('web', 194, ['film'], { dilu: 4 }),
  'creature-card': T('web', 107, ['ui'], { dilu: 3 }),
  english: T('web', 76, ['ui'], { dilu: 2 }),
  menu: T('web', 39, ['ui']),
  sound: T('web', 23, ['ui']),
  'webkit-viewports': T('web', 3, ['ui']),
  'lab-browser': T('web', 17, ['life', 'perf']),
  'frame-parts': T('web', 62, ['perf']),
};
// nové soubory v tests/ se spustí i bez zápisu sem, jen až ve stupni 2; že zápis chybí, ohlásí tests/test-runner.mjs
// history-cost je měření pro člověka, shodu útesu s historií a bez ní hlídá history-same
export const POMOCNE = new Set(['live-reef', 'browser-pool', 'repro', 'stuck-probe', 'pripady', 'history-cost']);
for (const f of fs.readdirSync('tests').filter((f) => f.endsWith('.mjs'))) {
  const j = f.slice(0, -4);
  if (TESTY[j] || POMOCNE.has(j) || j.startsWith('_')) continue;
  const s = fs.readFileSync('tests/' + f, 'utf8');
  TESTY[j] = T(/chromium|webkit/.test(s) ? 'web' : /live-reef/.test(s) ? 'utes' : 'node', 30, [], { nezapsany: true });
}

export const CASTI = ['life', 'render', 'camera', 'film', 'ui', 'perf'];
// který soubor patří do které části; platí první shoda. Co se nenajde, nemá vlastní testy (dokumentace, infra)
const MAPA = [
  [/^src\/(director|film-|narrator)|^data\/(film-scripts|narace)|^docs\/film\/shots|^scripts\/(narace|validate)/, ['film']],
  [/^src\/(webgpu|glsl|gl\b|generated|materials|postprocess|light|render-targets|shadows|tiles|scheduler|edge-color|frame\.|sky|above-water|whole-reef)/, ['render']],
  [/^src\/(fish|anemone|corals|coral-spawning|plankton|jellyfish|hazards|moray|turtle|manta)\.js/, ['life', 'render']],
  [/^src\/(life|needs|fish-movement|collisions|critters|predator|reef-behaviors|visitors|rare-events|ecosystem|disturbances|random|lab)|^data\/.*\.(bin|json)|^tests\/lab\//, ['life']],
  [/^src\/(camera|free-camera|lenses|picking|viewport)/, ['camera']],
  [/^src\/(performance-overlay|frame-parts|pipeline-diag|saving-mode)/, ['perf']],
  [/^src\/(texts|layout|menu|dev-menu|panel|research|timeline|atlas|creature-card|loader|loading-screen|sound|music|unpack)|^PODMINKY|^scripts\/(texts|about|loading-screen)/, ['ui']],
  [/^src\/core\.js/, ['life', 'render', 'camera']],
  [/^scripts\/(build|pack|assets|presets)|^data\/.*\.jpg/, ['render', 'ui']],
  [/^src\//, CASTI],
];
export const castiSouboru = (f) => (MAPA.find(([r]) => r.test(f)) || [, []])[1];

// testy, které některý ze změněných souborů v tests/ nebo scripts/ načítají, přímo nebo přes jiný společný soubor
export function zavisle(soubory) {
  const jmena = [...new Set([...Object.keys(TESTY), ...POMOCNE])],
    zdroj = Object.fromEntries(jmena.map((j) => [j, fs.existsSync(`tests/${j}.mjs`) ? fs.readFileSync(`tests/${j}.mjs`, 'utf8') : ''])),
    nacita = (cesta) => jmena.filter((j) => zdroj[j].includes(`'${cesta}'`)),
    vse = new Set(soubory.flatMap((f) => (/^scripts\/[\w-]+\.mjs$/.test(f) ? nacita('../' + f) : /^tests\/[\w-]+\.mjs$/.test(f) ? nacita(f.replace('tests/', './')) : [])));
  for (const p of vse) for (const j of nacita(`./${p}.mjs`)) vse.add(j); // Set se při průchodu smí prodlužovat
  return new Set([...vse].filter((j) => TESTY[j]));
}

const vystup = (p, a) => {
  try {
    return execFileSync(p, a, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
  } catch (e) {
    return '';
  }
};
// změny proti main i to, co ještě není v commitu
export function zmenene() {
  const zaklad = ['origin/main', 'main'].map((v) => vystup('git', ['merge-base', 'HEAD', v]).trim()).find(Boolean) || 'HEAD';
  return [
    ...new Set(
      [vystup('git', ['diff', '--name-only', zaklad]), vystup('git', ['ls-files', '--others', '--exclude-standard'])].join('\n').split('\n').filter(Boolean),
    ),
  ];
}

// kolik jednotek práce smí běžet najednou: test v Node 1, útes tolik, kolik dostane vláken, prohlížeč 2
const JADER = os.availableParallelism(),
  VYKON = {
    quiet: { rozpocet: Math.min(3, JADER), web: 1, utes: 2 },
    balanced: { rozpocet: Math.max(2, Math.min(10, Math.floor(JADER * 0.6))), web: 2, utes: 4 },
    turbo: { rozpocet: Math.max(2, JADER - 2), web: 3, utes: 6 },
  };
// celá sada běží jen před vydáním a nic vedle ní, tak ze zásuvky dostane skoro celý počítač
export const vykonZ = (v, full = false) => {
  if (VYKON[v]) return v;
  if (v != 'auto') throw Error('neznámý --power=' + v);
  return process.platform == 'darwin' && /Battery Power/.test(vystup('pmset', ['-g', 'batt'])) ? 'quiet' : full ? 'turbo' : 'balanced';
};

const DLOUHY = 40; // s
const LIMIT = 15; // minut na jeden test, i na počítači, kde zrovna běží něco dalšího
const TEP = 20; // po kolika vteřinách ticha se ozve, co běží; mimo terminál
const testu = (n) => `${n} ${n == 1 ? 'test' : n > 1 && n < 5 ? 'testy' : 'testů'}`;
export const vterin = (s) => {
  const c = Math.round(s);
  return s < 9.95 ? s.toFixed(1) + ' s' : c < 90 ? c + ' s' : `${Math.floor(c / 60)} min ${String(c % 60).padStart(2, '0')} s`;
};

// test → úkoly: každý díl zvlášť. args navíc (--jen=) rozdělení vypnou
export function ukoly(jm, full, navic = []) {
  const t = { ...TESTY[jm], ...(full ? TESTY[jm].full : null) },
    n = navic.length ? 1 : t.dilu || 1;
  return Array.from({ length: n }, (_, i) => ({
    test: jm,
    jm: n > 1 ? `${jm} ${i + 1}/${n}` : jm,
    soubor: `tests/${jm}.mjs`,
    args: [...(t.args || []), ...navic, ...(n > 1 ? [`--dil=${i + 1}/${n}`] : [])],
    druh: t.druh,
    s: t.s / n,
    delen: n > 1,
  }));
}
const maPripady = (jm) => TESTY[jm].druh != 'unit' && fs.existsSync(`tests/${jm}.mjs`) && /from '\.\/pripady\.mjs'/.test(fs.readFileSync(`tests/${jm}.mjs`, 'utf8'));
const prikaz = (u) => ['node', u.soubor, ...u.args].join(' ');

// Rozvrh: kdo z fronty může hned běžet. Stejně počítá i odhad zbývajícího času, takže odhad odpovídá skutečnosti
const cena = (u, P) => Math.min(P.rozpocet, u.druh == 'web' ? 2 : u.druh == 'utes' ? (u.delen ? Math.ceil(P.utes / 2) : P.utes) : 1);
const vejdeSe = (u, bezi, P) =>
  bezi.reduce((a, x) => a + cena(x, P), 0) + cena(u, P) <= P.rozpocet && (u.druh != 'web' || bezi.filter((x) => x.druh == 'web').length < P.web);
export function odhad(bezi, fronta, P) {
  let cas = 0,
    // kdo už běží déle, než měl, asi hned neskončí: počítá se mu ještě čtvrtina toho, co uběhlo
    B = bezi.map((u) => ({ u, konec: u.uz < u.ceka ? Math.max(0.5, u.ceka - u.uz) : Math.max(0.5, u.uz / 4) }));
  const F = [...fronta];
  for (;;) {
    for (let i = 0; i < F.length; i++) if (vejdeSe(F[i], B.map((b) => b.u), P)) B.push({ u: F[i], konec: cas + F.splice(i--, 1)[0].ceka });
    if (!B.length) return cas;
    cas = Math.min(...B.map((b) => b.konec));
    B = B.filter((b) => b.konec > cas);
  }
}

const deti = new Set();
const zabij = (d) => {
  try {
    process.kill(-d.pid, 'SIGKILL'); // i s vnuky, třeba s prohlížečem
  } catch (e) {}
};
const DOCASNE = path.join(os.tmpdir(), `utes-test-${process.pid}`);
let stop = 0;
// spustí skript se záznamem toho, co čte
function spust(args, env = {}) {
  return new Promise((ok) => {
    fs.mkdirSync(DOCASNE, { recursive: true });
    const od = Date.now(),
      kam = path.join(DOCASNE, `stopa-${stop++}`),
      d = spawn(process.execPath, ['--import', pathToFileURL(path.resolve(STOPA)).href, ...args], { env: { ...process.env, ...env, UTES_STOPA: kam }, detached: true });
    let ven = '',
      vcas = true;
    deti.add(d);
    for (const p of [d.stdout, d.stderr]) p.setEncoding('utf8').on('data', (x) => (ven += x));
    const kon = setTimeout(() => ((vcas = false), zabij(d)), LIMIT * 60000);
    d.on('close', (kod) => {
      clearTimeout(kon);
      deti.delete(d);
      const stopa = fs.existsSync(kam) ? fs.readFileSync(kam, 'utf8') : '';
      fs.rmSync(kam, { force: true });
      ok({ ok: kod === 0, od, s: (Date.now() - od) / 1000, ven: vcas ? ven : ven + '\nneskončil do ' + LIMIT + ' minut', stopa });
    });
  });
}

// co se sestavuje a proč se to musí udělat znovu (proc), nebo null, když je sestavení čerstvé
function sestaveni(pam) {
  const kroky = JSON.parse(fs.readFileSync('package.json', 'utf8')).scripts.build.split('&&').map((k) => k.trim().split(/\s+/)),
    ukol = { jm: 'sestavení', soubor: kroky[0][1], args: kroky.flat() },
    vystupy = () => {
      const o = otisky();
      return [o('f|utes-web.html'), o('d|web|rek'), ...(fs.existsSync('web') ? fs.readdirSync('web', { recursive: true }).sort().map((f) => o('f|' + path.join('web', f))) : [])].join();
    };
  if (kroky.some((k) => k[0] != 'node')) throw Error('skript build v package.json má být node … && node …');
  const { plati, proc } = pam.najdi(ukol);
  return { kroky, ukol, vystupy, proc: plati ? (plati.vystup === vystupy() ? null : 'změnil se sestavený web') : proc };
}
// --list nesestavuje: když je sestavení staré, test, který čte stránku, by podle ní vypadal hotový, a přitom po sestavení poběží
export const poSestaveni = ({ prevzate, bezi }, proc) => {
  const cte = (u) => proc && Object.keys(u.vstupy || {}).some((k) => SESTAVENE.test(k.split('|')[1]));
  for (const u of prevzate) if (cte(u)) u.proc = `${proc}, stránka se sestaví znovu`;
  return { prevzate: prevzate.filter((u) => !cte(u)), bezi: [...bezi, ...prevzate.filter(cte)] };
};

// Sestaví web/ a utes-web.html, když se od minula změnil některý soubor, ze kterého vznikají, nebo někdo změnil je.
// Co sestavení čte, se zaznamená stejně jako u testu.
async function sestav(pam, znovu) {
  const { kroky, ukol, vystupy, proc } = sestaveni(pam);
  if (!znovu && !proc) return;
  for (let pokus = 0; ; pokus++) {
    let stopa = '';
    const od = Date.now();
    for (const k of kroky) {
      const v = await spust(k.slice(1));
      if (!v.ok) throw Error('sestavení selhalo\n' + v.ven.trim().split('\n').slice(-20).join('\n'));
      stopa += v.stopa;
    }
    const s = (Date.now() - od) / 1000,
      nejiste = pam.uloz(ukol, stopa, { od, s, navic: { vystup: vystupy() }, smiPsat: SESTAVENE });
    console.log(`sestaveno za ${vterin(s)}${nejiste ? ` (příště znovu: ${nejiste})` : ''}`);
    // zdroje se změnily pod rukama: stránka by mohla být napůl stará
    if (!/zatímco/.test(nejiste || '') || pokus == 2) return;
  }
}

// celou sadu smí mít na počítači rozběhnutou jen jeden worktree, ostatní počkají
const ZAMEK = path.join(os.tmpdir(), 'utes-test-full.lock');
// soubor vznikne odkazem, tedy rovnou i s číslem procesu; prázdný zámek by jiný worktree bral jako opuštěný
async function zamkni() {
  const muj = `${ZAMEK}.${process.pid}`,
    cti = (f) => {
      try {
        return +fs.readFileSync(f, 'utf8');
      } catch (e) {
        return 0;
      }
    };
  fs.writeFileSync(muj, String(process.pid));
  process.on('exit', () => {
    fs.rmSync(muj, { force: true });
    if (cti(ZAMEK) == process.pid) fs.rmSync(ZAMEK, { force: true });
  });
  for (let rekl = false; ; ) {
    try {
      fs.linkSync(muj, ZAMEK);
      return;
    } catch (e) {
      if (e.code != 'EEXIST') throw e;
      const pid = cti(ZAMEK);
      let zije = pid > 0;
      try {
        if (zije) process.kill(pid, 0);
      } catch (e2) {
        zije = e2.code == 'EPERM';
      }
      if (!zije) {
        // opuštěný zámek se odsune stranou; kdyby ho mezitím získal někdo jiný, vrátí se mu
        const stary = muj + '.stary';
        try {
          fs.renameSync(ZAMEK, stary);
          if (cti(stary) != pid) fs.linkSync(stary, ZAMEK);
        } catch (e2) {}
        fs.rmSync(stary, { force: true });
        continue;
      }
      if (!rekl) console.log(`čekám, až doběhne celá sada v jiném worktree (proces ${pid})`);
      rekl = true;
      await new Promise((r) => setTimeout(r, 2000));
    }
  }
}

const VOLBY = ['only', 'jen', 'section', 'long', 'list', 'fresh', 'reuse', 'power', 'verbose', 'help'],
  STUPNE = ['unit', 'changed', 'full'];
const napoveda = () => fs.readFileSync(fileURLToPath(import.meta.url), 'utf8').split('\nimport ')[0].replace(/^\/\/ ?/gm, '');

// díly téhož testu v jednom jméně: film-full 1/5, film-full 3/5 → film-full 1/5 3/5; všechny díly → film-full
export const jmena = (U) => {
  const m = new Map();
  for (const u of U) m.set(u.test, [...(m.get(u.test) || []), ...(u.delen ? [u.jm.split(' ').at(-1)] : [])]);
  return [...m].map(([j, d]) => (d.length && d.length == +d[0].split('/')[1] ? j : [j, ...d.sort()].join(' '))).join(', ');
};
// z výstupu testu jen to, co řekne, kde je chyba
const vytah = (ven) => {
  const r = ven.trim().split('\n'),
    dulezite = r.filter((x) => /CHYBA|Repro:|Znovu:|\b\w*Error\b|Nejhorší případ|^\s+at .*(tests|scripts)\//.test(x));
  return (dulezite.length ? dulezite : r.slice(-15)).slice(0, 20).map((x) => '      ' + x.trim().slice(0, 260)).join('\n');
};

async function main() {
  const A = process.argv.slice(2),
    ma = (k) => A.includes('--' + k),
    hodnota = (k) => (A.find((a) => a.startsWith(`--${k}=`)) || '').slice(k.length + 3),
    neznama = A.find((a) => (a.startsWith('--') ? !VOLBY.includes(a.slice(2).split('=')[0]) : !STUPNE.includes(a)));
  if (ma('help')) return console.log(napoveda());
  if (neznama) throw Error(`neznámá volba ${neznama}, jsou: ${VOLBY.map((v) => '--' + v).join(' ')} (popis: --help)`);
  const stupen = A.find((a) => STUPNE.includes(a)) || 'changed',
    jen = hodnota('only'),
    full = stupen == 'full',
    pripad = hodnota('jen'),
    cerstve = ma('fresh') || (full && !jen && !ma('reuse')),
    zac = Date.now();
  let casti = [],
    cely = full, // s plným porovnáním jader
    vyber = Object.keys(TESTY).filter((j) => TESTY[j].druh == 'unit');
  if (jen) {
    vyber = [...new Set(jen.split(','))];
    const nejsou = vyber.filter((j) => !TESTY[j]);
    if (nejsou.length) throw Error(`takový test není: ${nejsou}, jsou: ${Object.keys(TESTY).join(' ')}`);
  } else if (full) vyber = Object.keys(TESTY);
  else if (stupen == 'changed') {
    const soubory = zmenene();
    casti = hodnota('section') ? hodnota('section').split(',') : CASTI.filter((c) => soubory.some((f) => castiSouboru(f).includes(c)));
    const spatne = casti.filter((c) => !CASTI.includes(c));
    if (spatne.length) throw Error(`neznámá část ${spatne}, jsou: ${CASTI}`);
    // co trvá déle než DLOUHY, počká na celou sadu, ať je npm test do půl minuty; --long je přidá
    // změněný společný soubor (tests/browser-pool.mjs…) patří ke všem testům, které ho používají
    const pouzivaji = hodnota('section') ? new Set() : zavisle(soubory),
      patri = Object.keys(TESTY).filter((j) => TESTY[j].druh != 'unit' && (pouzivaji.has(j) || TESTY[j].casti.some((c) => casti.includes(c))));
    vyber.push(...patri.filter((j) => (TESTY[j].s <= DLOUHY && !TESTY[j].dlouhy) || ma('long')));
    // samy testy, které se změnily
    for (const f of hodnota('section') ? [] : soubory) {
      const j = (f.match(/^tests\/([\w-]+)\.mjs$/) || [])[1];
      if (TESTY[j]) vyber.push(j);
    }
    cely = soubory.some((f) => /^src\/(webgpu|glsl-to-wgsl)\.js$/.test(f)) && casti.includes('render');
    vyber = [...new Set(vyber)];
    console.log(`části: ${casti.join(', ') || 'žádná, stačí stupeň 0'}`);
    const zbyva = patri.filter((j) => !vyber.includes(j));
    if (zbyva.length) console.log(`na celou sadu zbývá: ${zbyva.join(', ')} (--long je přidá)`);
  }
  if (pripad && (vyber.length != 1 || !jen)) throw Error('--jen potřebuje právě jeden test v --only');
  // jiný test by volbu přešel, nebo podle ní nevybral nic a prošel naprázdno
  if (pripad && !maPripady(vyber[0])) throw Error(`${vyber[0]} není rozdělený na případy (tests/pripady.mjs), --jen v něm nic nevybere; umí to: ${Object.keys(TESTY).filter(maPripady).join(' ')}`);

  const jmVykon = vykonZ(hodnota('power') || 'auto', full && !jen),
    P = stupen == 'unit' && !jen ? { rozpocet: Math.max(2, Math.min(8, JADER)), web: 0, utes: 1 } : VYKON[jmVykon],
    vse = vyber.flatMap((j) => ukoly(j, cely, pripad ? [`--jen=${pripad}`] : [])),
    prohlizec = vse.some((u) => u.druh == 'web'),
    P_ = prohlizec ? await import('../tests/browser-pool.mjs') : null,
    pam = pamet({ prohlizec: () => P_?.verzeProhlizecu(), vykon: jmVykon });
  // obvyklá doba zdejších běhů; dokud není, tak z tabulky, přepočtená podle toho, oč je tenhle počítač pomalejší
  for (const u of vse) u.obvykle = pam.doba(u);
  const pomery = vse.filter((u) => u.obvykle && u.s > 1).map((u) => u.obvykle.s / u.s).sort((a, b) => a - b),
    ocekavej = (p) => vse.forEach((u) => (u.ceka = u.obvykle ? u.obvykle.s : u.s * p));
  ocekavej(pomery.length ? pomery[pomery.length >> 1] : 1);
  // nejdelší jdou první, ať na konci nečeká jeden dlouhý sám
  const podleDelky = (U) => U.sort((a, b) => b.ceka - a.ceka || (a.jm < b.jm ? -1 : 1));
  const roztrid = () => {
    const ot = otisky(),
      z = { prevzate: [], bezi: [] };
    for (const u of vse) {
      const n = cerstve ? { proc: 'vynuceno' } : pam.najdi(u, ot);
      u.proc = n.proc;
      u.vstupy = n.plati?.vstupy;
      (n.plati ? z.prevzate : z.bezi).push(u);
    }
    podleDelky(z.bezi);
    return z;
  };

  if (ma('list')) {
    const { prevzate, bezi } = poSestaveni(roztrid(), prohlizec ? sestaveni(pam).proc : null);
    podleDelky(bezi);
    if (prevzate.length) console.log(`převezme se (${prevzate.length}): ${jmena(prevzate)}`);
    if (bezi.length) console.log(`poběží (${bezi.length}), odhad ${vterin(odhad([], bezi, P))}:`);
    for (const u of bezi) console.log(`  ${u.jm.padEnd(24)} ${vterin(u.ceka).padStart(8)}  ${u.proc}`);
    return;
  }
  if (full && !jen) await zamkni();
  const prohlizece = [];
  let konci = false; // při ukončení se z fronty nesmí spustit další test
  const uklid = async () => {
    konci = true;
    const zbyle = [...deti].map((d) => new Promise((r) => d.once('close', r)));
    for (const d of deti) zabij(d);
    await Promise.race([Promise.all(zbyle), new Promise((r) => setTimeout(r, 5000).unref())]);
    await Promise.all(prohlizece.map(async (b) => (await b)?.close().catch(() => {})));
    fs.rmSync(DOCASNE, { recursive: true, force: true });
  };
  for (const s of ['SIGINT', 'SIGTERM']) process.on(s, () => uklid().then(() => process.exit(130)));
  try {
    if (prohlizec) await sestav(pam, cerstve);
    const { prevzate, bezi: fronta } = roztrid(),
      vysl = [],
      bezi = new Set(),
      LOGY = 'tests/output/logy',
      celkem = fronta.length;
    fs.mkdirSync(LOGY, { recursive: true });
    if (prevzate.length) console.log(`převzato (${prevzate.length}), od minula beze změny: ${jmena(prevzate)}`);
    if (celkem && stupen != 'unit') console.log(`${testu(celkem)}${jmVykon == 'balanced' ? '' : `, výkon ${jmVykon}`}, nejvýš ${P.rozpocet} jednotek práce naráz (prohlížeč za 2), odhad ${vterin(odhad([], fronta, P))}`);

    // Průběh: v terminálu jeden přepisovaný řádek, jinde (agent, log) jen občas shrnutí, ať výstup zůstane krátký
    const tty = process.stdout.isTTY,
      kazdy = tty || ma('verbose');
    let nove = [],
      naposled = Date.now();
    const pis = (r) => {
        if (tty) process.stdout.write('\r\x1b[2K');
        console.log(r);
        naposled = Date.now();
      },
      stav = () => {
        const B = [...bezi].map((u) => ((u.uz = (Date.now() - u.od) / 1000), u)),
          dlouho = B.sort((a, b) => b.uz - a.uz).map((u) => `${u.jm} ${Math.round(u.uz)} s`);
        return `${vysl.length}/${celkem} hotovo, zbývá asi ${vterin(odhad(B, fronta, P))}, běží: ${dlouho.slice(0, 5).join(', ')}${dlouho.length > 5 ? ` a ${dlouho.length - 5} dalších` : ''}`;
      },
      hodiny = setInterval(() => {
        for (const u of bezi) {
          const uz = (Date.now() - u.od) / 1000;
          if (u.obvykle?.n > 1 && !u.varovan && uz > 5 && uz > 2 * u.obvykle.s) {
            u.varovan = true;
            pis(`POZOR ${u.jm} běží už ${vterin(uz)}, obvykle ${vterin(u.obvykle.s)}`);
          }
        }
        if (!bezi.size) return;
        if (tty) process.stdout.write('\r\x1b[2K' + stav().slice(0, (process.stdout.columns || 120) - 1));
        else if (Date.now() - naposled > TEP * 1000) {
          pis(`… ${stav()}${nove.length ? `; prošlo: ${jmena(nove)}` : ''}`);
          nove = [];
        }
      }, 1000);

    // každé místo pro prohlížečový test má vlastní Chromium: ve společném by všechny stránky čekaly na jeden grafický proces
    const volna = Array.from({ length: P.web }, (_, i) => i),
      adresa = async (i) => (await (prohlizece[i] ||= P_.chromium.launchServer({ args: P_.PREP }))).wsEndpoint();
    let chyba = null;
    await new Promise((hotovo) => {
      const jeden = async (u) => {
        const misto = u.druh == 'web' ? volna.shift() : null,
          env = { LIVE_REEF_WORKERS: String(u.druh == 'utes' ? cena(u, P) : 1) };
        u.od = Date.now();
        bezi.add(u);
        if (misto !== null) env.UTES_BROWSER_WS = await adresa(misto);
        const v = await spust([u.soubor, ...u.args], env);
        if (konci) return;
        bezi.delete(u);
        if (misto !== null) volna.push(misto);
        const log = `${LOGY}/${u.jm.replace(/[^\w-]+/g, '_')}.txt`;
        fs.writeFileSync(log, v.ven);
        Object.assign(u, { ok: v.ok, trvalo: v.s, log });
        vysl.push(u);
        if (v.ok) {
          pam.zapisDobu(u, v.s);
          u.nejiste = pam.uloz(u, v.stopa, v);
          nove.push(u);
          if (kazdy) pis(`ok    ${u.jm} ${vterin(v.s)}`);
        } else {
          pam.zapomen(u);
          pis(`CHYBA ${u.jm} ${vterin(v.s)}\n${vytah(v.ven)}\n      celý výstup: ${log}\n      znovu: ${prikaz(u)}`);
        }
        // dokud nejsou zdejší doby známé, odhad se opravuje podle toho, co už doběhlo
        if (!pomery.length) {
          const h = vysl.filter((x) => x.s >= 2);
          if (h.length) ocekavej(h.reduce((a, x) => a + x.trvalo, 0) / h.reduce((a, x) => a + x.s, 0));
        }
        dal();
      };
      const dal = () => {
        if (konci) return;
        for (let i = 0; i < fronta.length; i++)
          if (vejdeSe(fronta[i], [...bezi], P)) jeden(fronta.splice(i--, 1)[0]).catch((e) => ((chyba = e), hotovo()));
        if (vysl.length == celkem) hotovo();
      };
      dal();
    });
    clearInterval(hodiny);
    if (tty) process.stdout.write('\r\x1b[2K');
    if (chyba) throw chyba;
    const zle = vysl.filter((u) => !u.ok),
      s = (Date.now() - zac) / 1000,
      pomale = [...vysl].sort((a, b) => b.trvalo - a.trvalo).slice(0, 5),
      nejiste = vysl.filter((u) => u.nejiste);
    if (celkem > 5) console.log(`nejdelší: ${pomale.map((u) => `${u.jm} ${vterin(u.trvalo)}`).join(', ')}`);
    if (nejiste.length && stupen != 'unit') console.log(`pokaždé poběží znovu: ${nejiste.map((u) => `${u.jm} (${u.nejiste})`).join(', ')}`);
    fs.writeFileSync(
      'tests/output/vysledek.json',
      JSON.stringify(
        {
          proslo: !zle.length,
          vterin: +s.toFixed(1),
          vykon: jmVykon,
          casti,
          prevzato: prevzate.map((u) => u.jm),
          bezelo: vysl.map((u) => ({ test: u.jm, ok: u.ok, vterin: +u.trvalo.toFixed(1), proc: u.proc, znovu: prikaz(u), log: u.log })),
        },
        null,
        1,
      ),
    );
    console.log(`${zle.length ? 'NEPROŠLO: ' + zle.map((u) => u.jm).join(', ') : 'VŠE PROŠLO'} (${testu(celkem)}${prevzate.length ? ` a ${prevzate.length} převzato` : ''}, ${vterin(s)})`);
    process.exitCode = zle.length ? 1 : 0;
  } finally {
    await uklid();
  }
}
if (import.meta.main)
  main().catch((e) => {
    console.error(e.message);
    process.exitCode = 1;
  });
