// Testy ve čtyřech stupních. Souběh hlídá jediný společný rozpočet, takže se vlákna útesů nenásobí s počtem testů.
//   npm run test:unit                    stupeň 0: jen Node, bez prohlížeče a bez sestavení, do 3 s. Běží i na GitHubu
//   npm test                             stupeň 1: stupeň 0 a testy částí hry, které změnil git diff proti main
//   npm test -- --section=life,film      totéž pro vyjmenované části; --long přidá i testy delší než 40 s
//   npm run test:full                    stupeň 2: všechno, před sloučením a před vydáním
//   node scripts/test.mjs --only=picking,sound      jen vyjmenované testy
// Volby: --power=auto|quiet|balanced|turbo (auto: na baterii quiet, ze zásuvky balanced), --list jen vypíše, co by běželo.
// Stupeň 3 je útes v ruce: #lab= v prohlížeči, simulátor (npm run sim:check) a skutečný telefon.
import { spawn, execFileSync } from 'child_process';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { fileURLToPath } from 'url';
const KORE = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
process.chdir(KORE);

// druh: node = jen procesor; utes = vlákna s útesem (tests/live-reef.mjs); web = prohlížeč.
// s = kolik vteřin trvá na Apple M5 Pro v režimu balanced, nejdelší jdou první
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
  // útes v Node
  ecosystem: T('utes', 130, ['life']),
  'stuck-fish': T('utes', 115, ['life']),
  'rare-events': T('utes', 20, ['life']),
  continuity: T('utes', 9, ['life', 'ui']),
  director: T('utes', 37, ['film']),
  'film-all-shots': T('utes', 11, ['film', 'life']),
  'film-full': T('utes', 420, ['film']),
  'big-fish': T('web', 22, ['film', 'life']),
  'manta-fish': T('web', 9, ['film', 'life']),
  narrator: T('web', 19, ['film', 'ui']),
  'film-transitions': T('utes', 20, ['film']),
  lenses: T('node', 2, ['camera', 'life']),
  timeline: T('utes', 2, ['ui', 'life']),
  research: T('node', 4, ['ui']),
  // prohlížeč
  'compare-renderers': T('web', 24, ['render'], { args: ['--smoke'] }),
  'webgl-fallback': T('web', 7, ['render']),
  'change-while-loading': T('web', 3, ['render', 'ui']),
  'webgpu-pipelines': T('web', 9, ['render', 'perf']),
  'still-after-scroll': T('web', 4, ['render', 'camera']),
  'under-surface': T('web', 3, ['render']),
  'free-camera': T('web', 55, ['camera']),
  'camera-angles': T('web', 60, ['camera', 'render']),
  navigation: T('utes', 12, ['camera']),
  picking: T('web', 17, ['camera']),
  'film-frame': T('web', 45, ['film']),
  'film-hard-cut': T('web', 194, ['film']),
  'creature-card': T('web', 107, ['ui']),
  english: T('web', 76, ['ui']),
  menu: T('web', 39, ['ui']),
  sound: T('web', 23, ['ui']),
  'webkit-viewports': T('web', 3, ['ui']),
  'lab-browser': T('web', 17, ['life', 'perf']),
  'history-cost': T('web', 200, ['perf', 'life']), // měření ceny historie, na kontrolu pohledem
  'frame-parts': T('web', 62, ['perf']),
};
// nové soubory v tests/ se spustí i bez zápisu sem, jen až ve stupni 2
const POMOCNE = new Set(['live-reef', 'browser-pool', 'repro', 'stuck-probe']);
for (const f of fs.readdirSync('tests').filter((f) => f.endsWith('.mjs'))) {
  const j = f.slice(0, -4);
  if (TESTY[j] || POMOCNE.has(j)) continue;
  const s = fs.readFileSync('tests/' + f, 'utf8');
  TESTY[j] = T(/chromium|webkit/.test(s) ? 'web' : /live-reef/.test(s) ? 'utes' : 'node', 30);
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

// testy, které přímo nebo přes jiný společný soubor načítají některý ze změněných
export function zavisle(soubory) {
  const zdroj = Object.fromEntries([...Object.keys(TESTY), ...POMOCNE].map((j) => [j, fs.existsSync(`tests/${j}.mjs`) ? fs.readFileSync(`tests/${j}.mjs`, 'utf8') : ''])),
    vse = new Set(soubory.map((f) => (f.match(/^tests\/([\w-]+)\.mjs$/) || [])[1]).filter((j) => POMOCNE.has(j)));
  for (const p of vse) for (const j in zdroj) if (zdroj[j].includes(`./${p}.mjs`)) vse.add(j); // Set se při průchodu smí prodlužovat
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
    balanced: { rozpocet: Math.max(2, Math.min(8, Math.floor(JADER / 2))), web: 2, utes: 4 },
    turbo: { rozpocet: Math.max(2, JADER - 2), web: 3, utes: 6 },
  };
export const vykonZ = (v) => {
  if (VYKON[v]) return v;
  if (v != 'auto') throw Error('neznámý --power=' + v);
  return process.platform == 'darwin' && /Battery Power/.test(vystup('pmset', ['-g', 'batt'])) ? 'quiet' : 'balanced';
};

const DLOUHY = 40; // s
const LIMIT = 15; // minut na jeden test, i na počítači, kde zrovna běží něco dalšího
const deti = new Set();
const zabij = (d) => {
  try {
    process.kill(-d.pid, 'SIGKILL'); // i s vnuky, třeba s prohlížečem
  } catch (e) {}
};
function spust(jm, t, env) {
  return new Promise((ok) => {
    const zac = Date.now(),
      d = spawn(process.execPath, ['tests/' + jm + '.mjs', ...(t.args || [])], { env: { ...process.env, ...env }, detached: true });
    let ven = '',
      vcas = true;
    deti.add(d);
    for (const p of [d.stdout, d.stderr]) p.on('data', (x) => (ven += x));
    const kon = setTimeout(() => ((vcas = false), zabij(d)), LIMIT * 60000);
    d.on('close', (kod) => {
      clearTimeout(kon);
      deti.delete(d);
      ok({ jm, ok: kod === 0, s: (Date.now() - zac) / 1000, ven: vcas ? ven : ven + '\nneskončil do ' + LIMIT + ' minut' });
    });
  });
}

// web/ a utes-web.html starší než zdroje se před testy v prohlížeči sestaví znovu
function sestav() {
  const nej = (d) => Math.max(...fs.readdirSync(d, { withFileTypes: true }).map((e) => (e.isDirectory() ? nej(path.join(d, e.name)) : fs.statSync(path.join(d, e.name)).mtimeMs)));
  const zdroje = Math.max(...['src', 'data', 'scripts', 'icons'].map(nej), ...['package.json', 'CHANGELOG.md', 'PODMINKY.md', 'PODMINKY.en.md', 'docs/film/shots.json'].filter(fs.existsSync).map((f) => fs.statSync(f).mtimeMs));
  if (['utes-web.html', 'web/index.html'].every((f) => fs.existsSync(f) && fs.statSync(f).mtimeMs > zdroje)) return;
  const zac = Date.now();
  execFileSync('npm', ['run', '--silent', 'build'], { stdio: ['ignore', 'ignore', 'inherit'] });
  console.log(`sestaveno za ${((Date.now() - zac) / 1000).toFixed(1)} s`);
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

async function main() {
  const A = process.argv.slice(2),
    hodnota = (k) => (A.find((a) => a.startsWith(`--${k}=`)) || '').split('=')[1],
    stupen = A.find((a) => ['unit', 'changed', 'full'].includes(a)) || 'changed',
    jen = hodnota('only'),
    zac = Date.now();
  let casti = [],
    vyber = Object.keys(TESTY).filter((j) => TESTY[j].druh == 'unit');
  if (jen) {
    vyber = jen.split(',');
    const nejsou = vyber.filter((j) => !TESTY[j]);
    if (nejsou.length) throw Error('takový test není: ' + nejsou);
  } else if (stupen == 'full') {
    vyber = Object.keys(TESTY);
    TESTY['compare-renderers'].args = ['--full'];
    TESTY['compare-renderers'].s = 229;
  } else if (stupen == 'changed') {
    const soubory = zmenene();
    casti = hodnota('section') ? hodnota('section').split(',') : CASTI.filter((c) => soubory.some((f) => castiSouboru(f).includes(c)));
    const spatne = casti.filter((c) => !CASTI.includes(c));
    if (spatne.length) throw Error(`neznámá část ${spatne}, jsou: ${CASTI}`);
    // co trvá déle než DLOUHY, počká na celou sadu, ať je npm test do půl minuty; --long je přidá
    // změněný společný soubor (tests/browser-pool.mjs…) patří ke všem testům, které ho používají
    const pouzivaji = hodnota('section') ? new Set() : zavisle(soubory),
      patri = Object.keys(TESTY).filter((j) => TESTY[j].druh != 'unit' && (pouzivaji.has(j) || TESTY[j].casti.some((c) => casti.includes(c))));
    vyber.push(...patri.filter((j) => TESTY[j].s <= DLOUHY || A.includes('--long')));
    // samy testy, které se změnily
    for (const f of hodnota('section') ? [] : soubory) {
      const j = (f.match(/^tests\/([\w-]+)\.mjs$/) || [])[1];
      if (TESTY[j]) vyber.push(j);
    }
    if (soubory.some((f) => /^src\/(webgpu|glsl-to-wgsl)\.js$/.test(f)) && casti.includes('render')) TESTY['compare-renderers'].args = ['--full'];
    vyber = [...new Set(vyber)];
    console.log(`části: ${casti.join(', ') || 'žádná, stačí stupeň 0'}`);
    const zbyva = patri.filter((j) => !vyber.includes(j));
    if (zbyva.length) console.log(`na celou sadu zbývá: ${zbyva.join(', ')}`);
  }
  if (A.includes('--list')) return console.log(vyber.join('\n'));

  const jmVykon = vykonZ(hodnota('power') || 'auto'),
    P = stupen == 'unit' && !jen ? { rozpocet: Math.max(2, Math.min(8, JADER)), web: 0, utes: 1 } : VYKON[jmVykon],
    prohlizec = vyber.some((j) => TESTY[j].druh == 'web'),
    env = {};
  if (stupen == 'full' && !jen) await zamkni();
  let pool = null,
    konci = false; // při ukončení se z fronty nesmí spustit další test
  const uklid = async () => {
    konci = true;
    const zbyle = [...deti].map((d) => new Promise((r) => d.once('close', r)));
    for (const d of deti) zabij(d);
    await Promise.race([Promise.all(zbyle), new Promise((r) => setTimeout(r, 5000).unref())]);
    await pool?.close().catch(() => {});
  };
  for (const s of ['SIGINT', 'SIGTERM']) process.on(s, () => uklid().then(() => process.exit(130)));
  try {
    if (prohlizec) {
      sestav();
      const { chromium, PREP } = await import('../tests/browser-pool.mjs');
      pool = await chromium.launchServer({ args: PREP });
      env.UTES_BROWSER_WS = pool.wsEndpoint();
    }
    if (stupen != 'unit') console.log(`${vyber.length} testů, výkon ${jmVykon}: nejvýš ${P.rozpocet} jednotek a ${P.web} prohlížečové testy naráz`);
    const cena = (t) => Math.min(P.rozpocet, t.druh == 'web' ? 2 : t.druh == 'utes' ? P.utes : 1),
      fronta = [...vyber].sort((a, b) => TESTY[b].s - TESTY[a].s),
      vysl = [];
    let volno = P.rozpocet,
      webu = 0;
    await new Promise((hotovo) => {
      const dal = () => {
        if (konci) return;
        for (let i = 0; i < fronta.length; i++) {
          const j = fronta[i],
            t = TESTY[j],
            c = cena(t);
          if (c > volno || (t.druh == 'web' && webu >= P.web)) continue;
          fronta.splice(i--, 1);
          volno -= c;
          if (t.druh == 'web') webu++;
          spust(j, t, { ...env, LIVE_REEF_WORKERS: String(t.druh == 'utes' ? c : 1) }).then((v) => {
            if (konci) return;
            volno += c;
            if (t.druh == 'web') webu--;
            vysl.push(v);
            console.log(`${v.ok ? 'ok   ' : 'CHYBA'} ${j} ${v.s.toFixed(1)} s`);
            if (!v.ok) console.log(v.ven.trim().split('\n').slice(-15).map((r) => '      ' + r.slice(0, 260)).join('\n'));
            dal();
          });
        }
        if (vysl.length == vyber.length) hotovo();
      };
      dal();
    });
    const zle = vysl.filter((v) => !v.ok).map((v) => v.jm);
    console.log(`${zle.length ? 'NEPROŠLO: ' + zle.join(', ') : 'VŠE PROŠLO'} (${vysl.length} testů, ${((Date.now() - zac) / 1000).toFixed(1)} s)`);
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
