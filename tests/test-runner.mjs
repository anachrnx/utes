// Hlídá samotný runner testů (scripts/test.mjs) a jeho paměť výsledků (scripts/test-cache.mjs): node tests/test-runner.mjs
// Kdyby paměť přehlédla některý vstup, rozbitá změna by vypadala jako otestovaná. Proto se tu postaví malý repozitář s vlastními testy,
// runner je v něm opravdu spustí, a pak se mění jeden druh vstupu po druhém a kontroluje se, že právě dotčené testy musí běžet znovu.
import { execFileSync, spawnSync } from 'child_process';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { fileURLToPath } from 'url';
import { pamet, vstupyZeStopy } from '../scripts/test-cache.mjs';
import { CASTI, castiSouboru, jmena, odhad, POMOCNE, poSestaveni, TESTY, ukoly, vterin, zavisle } from '../scripts/test.mjs';
import { rozdel, vyberPripady } from './pripady.mjs';

const KORE = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
let chyb = 0;
const over = (jm, ok, co = '') => {
  console.log(`${ok ? 'ok   ' : 'CHYBA'} ${jm}${co === '' ? '' : ': ' + (typeof co == 'string' ? co : JSON.stringify(co))}`);
  if (!ok) chyb++;
};

// ---------- tabulka testů
{
  const soubory = fs.readdirSync(path.join(KORE, 'tests')).filter((f) => f.endsWith('.mjs') && !f.startsWith('_')).map((f) => f.slice(0, -4)),
    nezapsane = Object.keys(TESTY).filter((j) => TESTY[j].nezapsany);
  over('každý test je zapsaný v TESTY (scripts/test.mjs), jinak by ho npm test nikdy nevybral', !nezapsane.length, nezapsane.join(', '));
  over('každý zapsaný test existuje', Object.keys(TESTY).every((j) => soubory.includes(j)), Object.keys(TESTY).filter((j) => !soubory.includes(j)).join(', '));
  over('pomocné soubory existují', [...POMOCNE].every((j) => soubory.includes(j)));
  over('testy mají jen známé části', Object.values(TESTY).every((t) => t.casti.every((c) => CASTI.includes(c))));
  const bez = Object.keys(TESTY).filter((j) => TESTY[j].druh != 'unit' && !TESTY[j].casti.length);
  over('každý test nad stupněm 0 patří do některé části', !bez.length, bez.join(', '));
  const nikam = fs.readdirSync(path.join(KORE, 'src')).filter((f) => !castiSouboru('src/' + f).length);
  over('každý soubor v src/ patří do některé části', !nikam.length, nikam.join(', '));
  const z = zavisle(['tests/browser-pool.mjs']);
  over('změna společného souboru vybere i testy, které ho mají přes jiný', z.has('sound') && z.has('zoom-in') && !z.has('layout'), [...z].length);
  over('změna skriptu vybere testy, které ho načítají', zavisle(['scripts/dev.mjs']).has('lab-browser') && !zavisle(['scripts/dev.mjs']).has('picking'));
}

// ---------- díly: dohromady vždycky všechno, nic dvakrát
{
  const P = Array.from({ length: 23 }, (_, i) => ({ jm: 'p' + i, s: 1 + ((i * 7) % 11) }));
  let ok = true;
  for (let n = 1; n <= 23; n++) {
    const d = Array.from({ length: n }, (_, k) => vyberPripady(P, ['node', 't', `--dil=${k + 1}/${n}`]));
    ok &&= d.flat().length == 23 && new Set(d.flat()).size == 23;
  }
  over('díly pokryjí každý případ právě jednou', ok);
  const s = rozdel(P, 4).map((d) => d.reduce((a, p) => a + p.s, 0));
  over('díly jsou podobně dlouhé', Math.max(...s) - Math.min(...s) <= 11, s.join(' '));
  const spadne = (a) => {
    try {
      vyberPripady(P, ['node', 't', a]);
      return false;
    } catch (e) {
      return true;
    }
  };
  over('překlep v --jen, prázdný a nesmyslný díl jsou chyba', ['--jen=nic', '--dil=24/24', '--dil=0/3', '--dil=4/3', '--dil=a/b'].every(spadne));
  const u = ukoly('film-full', true);
  over('runner pustí všechny díly', u.length == TESTY['film-full'].dilu && u.every((x, i) => x.args.at(-1) == `--dil=${i + 1}/${u.length}`), u.length);
}

// ---------- odhad počítá stejně jako rozvrh
{
  const P = { rozpocet: 4, web: 1, utes: 2 },
    N = (ceka) => ({ druh: 'node', ceka }),
    W = (ceka) => ({ druh: 'web', ceka });
  over('časy se zaokrouhlují do minut správně', [9.94, 89.4, 89.6, 179.7].map(vterin).join() == '9.9 s,89 s,1 min 30 s,3 min 00 s', [9.94, 89.4, 89.6, 179.7].map(vterin));
  const D = ukoly('film-full', true);
  over('výpis testů pozná celý test od dílů', jmena(D) == 'film-full' && jmena([D[2], D[0]]) == 'film-full 1/5 3/5', jmena([D[2], D[0]]));
  over('odhad: čtyři najednou', odhad([], [N(3), N(3), N(3), N(3)], P) == 3);
  over('odhad: prohlížeče po jednom', odhad([], [W(5), W(5)], P) == 10);
  over('odhad: test, který běží déle než měl, neslibuje konec za chvilku', odhad([{ ...W(5), uz: 400 }], [], P) == 100);
  over('odhad: běžící test se počítá zbytkem', odhad([{ ...W(5), uz: 3 }], [W(5)], P) == 7);
}

// ---------- malý repozitář
const R = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'utes-runner-'))),
  pis = (f, t) => (fs.mkdirSync(path.dirname(path.join(R, f)), { recursive: true }), fs.writeFileSync(path.join(R, f), t)),
  cti = (f) => fs.readFileSync(path.join(R, f));
process.on('exit', () => fs.rmSync(R, { recursive: true, force: true }));
for (const f of ['test.mjs', 'test-cache.mjs', 'test-trace.mjs']) pis('scripts/' + f, fs.readFileSync(path.join(KORE, 'scripts', f)));
pis('package.json', '{"scripts":{"build":"node scripts/build.mjs"}}');
pis('src/hra.js', 'hra');
pis('src/jina.js', 'jina');
pis('src/vlakno.js', 'vlakno');
pis('src/proud.js', 'proud');
pis('src/slib.js', 'slib');
pis('src/otevreny.js', 'otevreny');
pis('data/sit.bin', Buffer.from([1, 2, 3]));
pis('data/scena.json', '{"a":1}');
pis('utes-web.html', 'stránka {"commit":"abc1234"}');
pis('tests/hloubeji.mjs', 'export const x = 1;');
pis('tests/pomocny.mjs', "export { x } from './hloubeji.mjs';");
pis('tests/vlakno.mjs', "import { parentPort } from 'worker_threads';import fs from 'fs';fs.readFileSync('src/vlakno.js');parentPort.postMessage(1);");
// čte každým způsobem, jaký se v testech vyskytuje
pis(
  'tests/ctenar.mjs',
  `import fs, { readFileSync } from 'fs';
import { readFile } from 'fs/promises';
import { Worker } from 'worker_threads';
import { x } from './pomocny.mjs';
if (x != 1) throw Error('x');
fs.readFileSync(new URL('../src/hra.js', import.meta.url));
readFileSync('data/sit.bin');
fs.closeSync(fs.openSync('src/otevreny.js'));
await readFile('src/slib.js');
await new Promise((r) => fs.createReadStream('src/proud.js').on('end', r).resume());
fs.readdirSync('data');
fs.existsSync('src/neni.js');
fs.readFileSync('utes-web.html');
await import('../data/scena.json', { with: { type: 'json' } });
await new Promise((r) => {
  const w = new Worker(new URL('./vlakno.mjs', import.meta.url));
  w.on('message', () => w.terminate().then(r)); // jako tests/live-reef.mjs
});
fs.mkdirSync('tests/output', { recursive: true });
fs.writeFileSync('tests/output/obrazek.png', process.env.BARVA || 'x');
fs.readFileSync('tests/output/obrazek.png');`,
);
pis('tests/maly.mjs', "import fs from 'fs';if(fs.readFileSync('src/jina.js','utf8')=='zle'){console.log('CHYBA jina je zle');process.exit(1)}");
pis('tests/program.mjs', "import { execSync } from 'child_process';execSync('ls')");
pis('tests/pisar.mjs', "import fs from 'fs';fs.writeFileSync('src/novy.js','1');fs.rmSync('src/novy.js')");
pis('tests/slepy.mjs', "import { Worker } from 'worker_threads';await new Promise((r)=>new Worker('1',{eval:true,execArgv:[],env:{}}).on('exit',r))");
pis('tests/zretezce.mjs', "import { Worker } from 'worker_threads';await new Promise((r)=>new Worker('1',{eval:true}).on('exit',r))");
// git rev-parse smí spustit každý: volá ho scripts/about.mjs kvůli commitu v menu
pis('tests/commit.mjs', "import fs from 'fs';fs.readFileSync('src/hra.js');(await import('node:child_process')).execSync('git rev-parse --short HEAD',{stdio:'ignore'})");
const git = (...a) => execFileSync('git', a, { cwd: R, stdio: 'ignore', env: { ...process.env, GIT_AUTHOR_NAME: 't', GIT_AUTHOR_EMAIL: 't@t', GIT_COMMITTER_NAME: 't', GIT_COMMITTER_EMAIL: 't@t' } });
git('init', '-q');
git('add', '-A');
git('commit', '-qm', 'x', '--no-gpg-sign');

const cisteProstredi = { ...process.env };
for (const p of ['UTES_STOPA', 'UTES_TESTY', 'BARVA', 'NODE_OPTIONS']) delete cisteProstredi[p];
const runner = (...a) => {
  const v = spawnSync(process.execPath, ['scripts/test.mjs', ...a], { cwd: R, encoding: 'utf8', env: cisteProstredi });
  return { kod: v.status, ven: v.stdout + v.stderr, json: fs.existsSync(path.join(R, 'tests/output/vysledek.json')) ? JSON.parse(cti('tests/output/vysledek.json')) : null };
};
const VSE = 'ctenar,maly,program,pisar,slepy,zretezce,commit',
  prvni = runner('--only=' + VSE);
over('první běh všechno spustí a projde', prvni.kod === 0 && prvni.json.bezelo.length == 7 && !prvni.json.prevzato.length, prvni.kod ? prvni.ven : '');

// paměť z tohohle procesu: vlastní stopa a prostředí se do ní nesmí plést
for (const p of ['UTES_TESTY', 'NODE_OPTIONS']) delete process.env[p];
let prohlizec = 'A';
const u = (jm, args = []) => ({ jm, soubor: `tests/${jm}.mjs`, args }),
  novaPamet = () => pamet({ kore: R, slozka: path.join(R, '.git/utes-testy'), prohlizec: () => prohlizec }),
  plati = (jm, args) => !!novaPamet().najdi(u(jm, args)).plati;
over('co čte jen soubory, to se zapamatuje', plati('ctenar') && plati('maly') && plati('commit'), [novaPamet().najdi(u('ctenar')).proc, novaPamet().najdi(u('commit')).proc].join());
for (const [jm, proc] of [['program', /spouští ls/], ['pisar', /zapisuje do src/], ['slepy', /vlákno/], ['zretezce', /vlákno/]])
  over(`na čem si nejsme jistí, to se nezapamatuje (${jm})`, !plati(jm) && proc.test(novaPamet().najdi(u(jm)).proc), novaPamet().najdi(u(jm)).proc);

// každý druh vstupu: změna → musí znovu, návrat → zase platí
const zmen = (co, f, novy, ceka = true) => {
  const byl = fs.existsSync(path.join(R, f)) ? cti(f) : null;
  if (novy === null) fs.rmSync(path.join(R, f));
  else pis(f, novy);
  const po = plati('ctenar'),
    proc = novaPamet().najdi(u('ctenar')).proc || '';
  if (byl === null) fs.rmSync(path.join(R, f));
  else pis(f, byl);
  over(ceka ? `${co} → test běží znovu, po vrácení ne` : `${co} → výsledek platí dál`, po == !ceka && plati('ctenar'), proc);
};
zmen('změna testu', 'tests/ctenar.mjs', cti('tests/ctenar.mjs') + '\n');
zmen('změna pomocného souboru', 'tests/pomocny.mjs', "export const x = 1;");
zmen('změna souboru, který načítá až pomocný', 'tests/hloubeji.mjs', 'export const x = 1; ');
zmen('změna src/ čteného přes URL', 'src/hra.js', 'jinak');
zmen('smazaný soubor', 'src/hra.js', null);
zmen('změna binárních dat', 'data/sit.bin', Buffer.from([1, 2, 4]));
zmen('změna importovaného JSON', 'data/scena.json', '{"a":2}');
zmen('změna souboru čteného proudem', 'src/proud.js', 'x');
zmen('změna souboru čteného slibem', 'src/slib.js', 'x');
zmen('změna souboru otevřeného přes openSync', 'src/otevreny.js', 'x');
zmen('změna souboru čteného ve vlákně', 'src/vlakno.js', 'x');
zmen('nový soubor ve vypsané složce', 'data/novy.bin', 'x');
zmen('vznik souboru, který test hledal a nenašel', 'src/neni.js', 'x');
zmen('jiný obsah sestavené stránky', 'utes-web.html', 'stránka 2 {"commit":"abc1234"}');
zmen('jiný commit v sestavené stránce', 'utes-web.html', 'stránka {"commit":"def5678"}', false);
zmen('změna souboru, který test nečte', 'src/jina.js', 'x', false);
zmen('vlastní výstup testu', 'tests/output/obrazek.png', 'y', false);
for (const f of ['test.mjs', 'test-cache.mjs', 'test-trace.mjs']) zmen(`změna runneru (${f})`, 'scripts/' + f, cti('scripts/' + f) + '\n');
over('jiné volby testu → běží znovu', !plati('ctenar', ['--full']));
process.env.BARVA = 'modrá';
over('nastavená proměnná, kterou test čte → běží znovu', !plati('ctenar') && plati('maly'), novaPamet().najdi(u('ctenar')).proc);
delete process.env.BARVA;

// prostředí: v záznamu se přepíše, jako by vznikl jinde
const slozka = path.join(R, '.git/utes-testy/vysledky/ctenar'),
  zaznam = path.join(slozka, fs.readdirSync(slozka).find((f) => f.endsWith('.json'))),
  puvodni = fs.readFileSync(zaznam, 'utf8'),
  prepis = (co, f) => {
    const z = JSON.parse(puvodni);
    f(z);
    fs.writeFileSync(zaznam, JSON.stringify(z));
    const p = novaPamet().najdi(u('ctenar'));
    over(`${co} → běží znovu`, !p.plati, p.proc);
    fs.writeFileSync(zaznam, puvodni);
  };
prepis('jiná verze Node', (z) => (z.prostredi.node = 'v1.0.0'));
prepis('jiný systém', (z) => (z.prostredi.stroj = 'jiny'));
prepis('jiné časové pásmo', (z) => (z.prostredi.jazyk = 'jiny'));
prepis('jiný prohlížeč', (z) => Object.assign(z, { playwright: true, prohlizec: 'B' }));
prepis('výsledek starší než dva týdny', (z) => (z.kdy -= 15 * 864e5));
prepis('poškozený záznam', (z) => delete z.vstupy);

// vstup se změní, zatímco test běží: nevíme, co viděl
{
  const stopa = '["start",0]\n["f","tests/maly.mjs"]\n["f","src/jina.js"]\n',
    P = novaPamet();
  const uk = { jm: 'behem', soubor: 'tests/maly.mjs', args: [] };
  over('vstup změněný za běhu se neuloží', /zatímco/.test(P.uloz(uk, stopa, { od: Date.now() - 1e6, s: 1 }) || '') && !novaPamet().najdi(uk).plati);
  over('vstup, který za běhu zmizel, se neuloží', /zatímco/.test(P.uloz(uk, stopa + '["f","src/zmizel.js"]\n', { od: fs.statSync(path.join(R, 'src')).ctimeMs - 1, s: 1 }) || ''));
  over('bez stopy se neuloží', !!vstupyZeStopy('', 'tests/maly.mjs').nejiste && !!vstupyZeStopy('["start",0]\n', 'tests/maly.mjs').nejiste);
}

// ---------- celý runner podruhé: převezme, řekne co, a selhání nikdy nepřevezme
const druhy = runner('--only=' + VSE);
over('druhý běh převezme, co se nezměnilo, a řekne to', druhy.kod === 0 && druhy.json.prevzato.join() == 'ctenar,maly,commit' && /převzato \(3\).*ctenar/.test(druhy.ven), druhy.json.prevzato.join());
over('--fresh spustí všechno', runner('--only=ctenar,maly', '--fresh').json.bezelo.length == 2);
pis('src/jina.js', 'zle');
const zly = runner('--only=ctenar,maly');
over(
  'chyba: kód 1, řádek s chybou, příkaz ke spuštění a celý výstup v souboru',
  zly.kod === 1 && /CHYBA jina je zle/.test(zly.ven) && /znovu: node tests\/maly\.mjs/.test(zly.ven) && /NEPROŠLO: maly/.test(zly.ven) && /jina je zle/.test(cti('tests/output/logy/maly.txt')),
  zly.kod === 1 ? '' : zly.ven,
);
over('selhání se nepamatuje', runner('--only=maly').kod === 1);
// tentýž obsah jednou prošel a teď selhal: dřívější úspěch musí zmizet
{
  const P = novaPamet(),
    uk = { jm: 'nahodny', soubor: 'tests/maly.mjs', args: [] };
  P.uloz(uk, '["start",0]\n["f","tests/maly.mjs"]\n', { od: Date.now() + 1e4, s: 1 });
  const byl = !!novaPamet().najdi(uk).plati;
  novaPamet().zapomen(uk);
  over('když totéž později selže, dřívější úspěch zmizí', byl && !novaPamet().najdi(uk).plati);
}
over('neznámá volba je chyba, ne tiché nic', runner('--sekce=life').kod === 1);
// test bez případů by volbu přešel, nebo by podle ní nevybral nic a prošel naprázdno
{
  const v = runner('--only=ctenar', '--jen=hudba');
  over('--jen u testu bez případů je chyba, ne úspěch naprázdno', v.kod === 1 && /není rozdělený na případy/.test(v.ven), v.ven.trim().slice(0, 80));
}
{
  const P = () => ({ prevzate: [{ jm: 'stranka', vstupy: { 'f|utes-web.html': 'x' } }, { jm: 'zdroje', vstupy: { 'f|src/hra.js': 'x' } }], bezi: [] }),
    stare = poSestaveni(P(), 'změna v src/fish.js'),
    cerstve = poSestaveni(P(), null);
  over(
    '--list po změně zdrojů neslíbí převzetí testu, který čte sestavenou stránku',
    stare.bezi.map((u) => u.jm).join() == 'stranka' && /src\/fish/.test(stare.bezi[0].proc) && stare.prevzate.length == 1 && cerstve.prevzate.length == 2,
  );
}
process.exit(chyb ? 1 : 0);
