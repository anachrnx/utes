// Ověří vypravěče filmu: node tests/narrator.mjs (po npm run build)
// Film se jen napodobuje (REZISER.hlas) a místo nahrávek se posílá tón 9 kHz, kam hudba nesahá,
// takže nezáleží na tom, jestli zkušební prohlížeč umí AAC. Část názvu scénáře jako parametr spustí jen ten.
import { PREP } from './compare-renderers.mjs';
import { createRequire } from 'module';
import { execSync } from 'child_process';
import http from 'http';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
const req = createRequire(import.meta.url);
let chromium;
try {
  ({ chromium } = req('playwright'));
} catch (e) {
  ({ chromium } = req(execSync('npm root -g').toString().trim() + '/playwright'));
}
const W = path.dirname(fileURLToPath(import.meta.url)) + '/../web';
const DELKA = 3; // s, délka zkušební nahrávky
const VETA = 'Ve skále čeká muréna.',
  JINA = 'Ryby opouštějí noční úkryty.';

function ton() {
  const sr = 24000,
    n = sr * DELKA,
    b = Buffer.alloc(44 + n * 2);
  b.write('RIFF', 0);
  b.writeUInt32LE(36 + n * 2, 4);
  b.write('WAVEfmt ', 8);
  b.writeUInt32LE(16, 16);
  b.writeUInt16LE(1, 20);
  b.writeUInt16LE(1, 22);
  b.writeUInt32LE(sr, 24);
  b.writeUInt32LE(sr * 2, 28);
  b.writeUInt16LE(2, 32);
  b.writeUInt16LE(16, 34);
  b.write('data', 36);
  b.writeUInt32LE(n * 2, 40);
  for (let i = 0; i < n; i++) b.writeInt16LE(Math.sin((i / sr) * 2 * Math.PI * 9000) * 6000, 44 + i * 2);
  return b;
}
const TON = ton();
// každý scénář má svůj server, aby mohly běžet vedle sebe
async function server() {
  const S = { zadano: [], rozbite: false };
  S.srv = http.createServer((q, r) => {
    const u = q.url.split('?')[0],
      f = W + (u == '/' ? '/index.html' : u);
    if (u.startsWith('/assets/narace/')) S.zadano.push(u);
    if (!/^\/(assets\/(narace\/)?)?[\w.-]*$/.test(u) || !fs.existsSync(f) || (S.rozbite && u.endsWith('.m4a'))) {
      r.statusCode = 404;
      return r.end();
    }
    let t = u.endsWith('.m4a') ? TON : fs.readFileSync(f);
    if (u == '/')
      t = t
        .toString()
        .replace('PEC = 4096', 'PEC=256')
        .replace(
          'requestAnimationFrame(smycka)})</script>',
          'window.__sn=()=>SNIM;window.__vy=VYPRAVEC;window.__hu=()=>HU?HU.hu.gain.value:0;window.__zv=v=>{zvukHlas(v);hudbaHlas(v)};' +
            'window.__film=null;window.__hraj=REZISER.hlas;REZISER.hlas=()=>window.__film;requestAnimationFrame(smycka)})</script>',
        );
    r.setHeader('content-type', u.endsWith('.json') ? 'application/json' : 'text/html');
    r.end(t);
  });
  await new Promise((r) => S.srv.listen(0, r));
  return S;
}

const PRIPRAV = (nast) => {
  localStorage.setItem('utes-panel', JSON.stringify({ mer: '.2', ...nast }));
  localStorage.setItem('utes-jazyk', 'cs');
  const spoj = AudioNode.prototype.connect;
  let an = null;
  AudioNode.prototype.connect = function (c, ...z) {
    if (c === this.context.destination) {
      an = this.context.createAnalyser();
      an.fftSize = 4096;
      an.smoothingTimeConstant = 0;
      spoj.call(this, an);
    }
    return spoj.call(this, c, ...z);
  };
  // o kolik dB tón vyčnívá nad okolí ve spektru
  window.__ton = () => {
    if (!an || an.context.state != 'running') return -99;
    const x = new Float32Array(an.frequencyBinCount),
      k = Math.round((9000 / an.context.sampleRate) * an.fftSize);
    an.getFloatFrequencyData(x);
    const spicka = Math.max(...x.slice(k - 2, k + 3));
    if (!(spicka > -60)) return -99; // pod tím je jen šum výpočtu
    const okoli = [...x.slice(k - 60, k - 20), ...x.slice(k + 20, k + 60)].sort((a, b) => a - b)[40];
    return spicka - okoli;
  };
};
const zazni = (p) => p.waitForFunction(() => __ton() > 25, null, { polling: 50, timeout: 8000 }),
  utichne = (p, ms = 1500) => p.waitForFunction(() => __ton() < 15, null, { polling: 50, timeout: ms }),
  film = (p, f) => p.evaluate((f) => void (window.__film = f), f),
  mlci = async (p, ms) => {
    for (const konec = Date.now() + ms; Date.now() < konec; await p.waitForTimeout(100)) {
      const t = await p.evaluate(() => __ton());
      if (t > 25) throw Error(`hlas mluví, a nemá (${t.toFixed()} dB)`);
    }
  },
  musi = (ok, co) => {
    if (!ok) throw Error(co);
  };

const Z = [
  [
    'bez zvuku se nic nestáhne',
    {},
    async (p, S) => {
      await film(p, { titulek: VETA, pauza: false });
      await p.waitForTimeout(1500);
      musi(!S.zadano.length, 'stáhlo se ' + S.zadano);
    },
  ],
  [
    'mimo film se nic nestáhne',
    { zvuk: 45, hudba: 45 },
    async (p, S) => {
      await p.waitForTimeout(1500);
      musi(!S.zadano.length, 'stáhlo se ' + S.zadano);
    },
  ],
  [
    'hlas přečte titulek, hudba ustoupí a vrátí se',
    { hudba: 45 },
    async (p, S) => {
      await p.waitForFunction(() => __hu() > 0.85, null, { polling: 100 });
      await film(p, { titulek: VETA.replace(' čeká', '\nčeká'), pauza: false }); // titulky se lámou, nahrávka ne
      await zazni(p);
      await p.waitForFunction(() => __hu() < 0.45, null, { polling: 50, timeout: 3000 });
      await utichne(p, 6000);
      await p.waitForFunction(() => __hu() > 0.8, null, { polling: 100, timeout: 6000 });
      await mlci(p, 1500); // stejný titulek dál svítí, podruhé se neříká
      musi(
        S.zadano.some((u) => /cs-03\./.test(u)) && !S.zadano.some((u) => /\/en-/.test(u)),
        'stáhla se jiná řeč: ' + S.zadano,
      );
    },
  ],
  [
    'hlas mluví i se samotným zvukem útesu',
    { zvuk: 45 },
    async (p, S) => {
      await film(p, { titulek: VETA, pauza: false });
      await zazni(p);
    },
  ],
  [
    'titulek bez nahrávky zůstane tichý',
    { zvuk: 45, hudba: 45 },
    async (p, S) => {
      await film(p, { titulek: 'Takovou větu nikdo nenamluvil.', pauza: false });
      await mlci(p, 2500);
      await film(p, { titulek: JINA, pauza: false });
      await zazni(p);
    },
  ],
  [
    'pauza hlas zastaví a pokračuje se od stejného místa',
    { hudba: 45 },
    async (p, S) => {
      await film(p, { titulek: VETA, pauza: false });
      await zazni(p);
      await p.waitForTimeout(1000);
      await film(p, { titulek: VETA, pauza: true });
      await utichne(p);
      await mlci(p, 1500);
      await film(p, { titulek: VETA, pauza: false });
      await zazni(p);
      const t = Date.now();
      await utichne(p, 6000);
      const zbytek = (Date.now() - t) / 1000;
      musi(zbytek > 0.8 && zbytek < DELKA - 0.3, `po pauze hlas mluvil ${zbytek} s`);
    },
  ],
  [
    'pauza, při které film uspí i zvuk, větu nezahodí',
    { hudba: 45 },
    async (p, S) => {
      await film(p, { titulek: VETA, pauza: false });
      await zazni(p);
      await p.waitForTimeout(1000);
      await film(p, { titulek: VETA, pauza: true });
      await p.evaluate(() => __zv(0)); // při pauze zvukHraje() neplatí
      await utichne(p);
      await mlci(p, 1500);
      await p.evaluate(() => __zv(45));
      await film(p, { titulek: VETA, pauza: false });
      await zazni(p);
      const t = Date.now();
      await utichne(p, 6000);
      const zbytek = (Date.now() - t) / 1000;
      musi(zbytek > 0.8 && zbytek < DELKA - 0.3, `po pauze hlas mluvil ${zbytek} s`);
    },
  ],
  [
    'konec titulku a konec filmu hlas utne',
    { hudba: 45 },
    async (p, S) => {
      await film(p, { titulek: VETA, pauza: false });
      await zazni(p);
      await film(p, { titulek: '', pauza: false });
      await utichne(p);
      await film(p, { titulek: JINA, pauza: false });
      await zazni(p);
      await film(p, null);
      await utichne(p);
    },
  ],
  [
    'skutečný film: hlas čte jeho titulky, při pauze stojí a s koncem skončí',
    { hudba: 45 },
    async (p, S) => {
      await p.evaluate(() => {
        REZISER.hlas = __hraj;
        REZISER.spust('pilot');
      });
      await zazni(p);
      musi(
        S.zadano.some((u) => /cs-00\./.test(u)),
        'první titulek pilotu má nahrávku 00, stáhlo se ' + S.zadano,
      );
      await p.evaluate(() => REZISER.pozastav());
      await utichne(p);
      await mlci(p, 700);
      await p.evaluate(() => REZISER.pokracuj());
      await zazni(p);
      await p.evaluate(() => REZISER.ukonci());
      await utichne(p);
    },
  ],
  [
    'zvuk zapnutý až během titulku',
    {},
    async (p, S) => {
      await film(p, { titulek: VETA, pauza: false });
      await p.waitForTimeout(500);
      await p.evaluate(() => __zv(45));
      await zazni(p);
      await p.evaluate(() => __zv(0));
      await utichne(p);
    },
  ],
  [
    'vypnutý vypravěč nic nestahuje a mlčí',
    { hudba: 45, vypravec: 0 },
    async (p, S) => {
      await film(p, { titulek: VETA, pauza: false });
      await mlci(p, 2000);
      musi(!S.zadano.length, 'stáhlo se ' + S.zadano);
      await p.evaluate(() => __vy.prepni(true));
      await zazni(p);
    },
  ],
  [
    'výpadek nahrávek film nezastaví',
    { hudba: 45 },
    async (p, S) => {
      S.rozbite = true;
      await film(p, { titulek: VETA, pauza: false });
      await mlci(p, 2000);
      const s = await p.evaluate(() => __sn());
      S.rozbite = false;
      await film(p, { titulek: JINA, pauza: false });
      await zazni(p);
      musi((await p.evaluate(() => __sn())) > s, 'obraz stojí');
    },
  ],
];
let zle = 0;
const b = await chromium.launch({ args: PREP }),
  fronta = Z.filter(([n]) => !process.argv[2] || n.includes(process.argv[2]));
async function zkus([jm, nast, f]) {
  const S = await server(),
    c = await b.newContext({ viewport: { width: 390, height: 700 }, hasTouch: true }),
    p = await c.newPage(),
    ch = [];
  p.setDefaultTimeout(30000);
  p.on('pageerror', (e) => ch.push(e.message));
  try {
    await p.addInitScript(PRIPRAV, nast);
    await p.goto(`http://localhost:${S.srv.address().port}/?webgl`);
    await p.waitForFunction(() => window.__sn && __sn() > 1, null, { polling: 200 });
    await p.touchscreen.tap(195, 300);
    await f(p, S);
    if (ch.length) throw Error(ch.join(' | '));
    console.log('OK   ', jm);
  } catch (e) {
    zle++;
    console.log('CHYBA', jm, e.message.split('\n')[0], ch.join(' | '));
  }
  await c.close();
  S.srv.close();
}
await Promise.all(
  Array.from({ length: 4 }, async () => {
    while (fronta.length) await zkus(fronta.shift());
  }),
);
await b.close();
process.exit(zle ? 1 : 0);
