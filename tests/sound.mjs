// Ověří, že hudba i efekty opravdu jdou na výstup: node tests/sound.mjs (po npm run build)
// Část názvu scénáře jako parametr spustí jen ten: node tests/sound.mjs hudba
// iPhone se jen napodobuje: zvuk smí pustit klepnutí, ne tah, a bez režimu „playback“ ho umlčí tichý režim.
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
const srv = http.createServer((q, r) => {
  const u = q.url.split('?')[0],
    f = W + (u == '/' ? '/index.html' : u);
  if (!/^\/(assets\/)?[\w.-]*$/.test(u) || !fs.existsSync(f)) {
    r.statusCode = 404;
    return r.end();
  }
  let t = fs.readFileSync(f);
  if (u == '/')
    t = t
      .toString()
      .replace('PEC = 4096', 'PEC=256')
      .replace(
        'requestAnimationFrame(smycka)})</script>',
        'window.__sn=()=>SNIM;window.__hlas=()=>hlasC+","+hudC;requestAnimationFrame(smycka)})</script>',
      );
  r.setHeader('content-type', f.endsWith('.js') ? 'text/javascript' : 'text/html');
  r.end(t);
});
await new Promise((r) => srv.listen(0, r));

const PRIPRAV = ({ iphone, nast }) => {
  localStorage.setItem('utes-panel', JSON.stringify({ mer: '.2', ...nast }));
  // odposlech všeho, co jde do reproduktoru
  const spoj = AudioNode.prototype.connect;
  let an = null;
  AudioNode.prototype.connect = function (c, ...z) {
    if (c === this.context.destination) {
      an = this.context.createAnalyser();
      an.fftSize = 32768;
      spoj.call(this, an);
    }
    return spoj.call(this, c, ...z);
  };
  const rezim = { type: 'auto' };
  if (iphone) {
    Object.defineProperty(navigator, 'audioSession', { value: rezim });
    let klep = false,
      z = null;
    const smi = new WeakSet(),
      pust = AudioContext.prototype.resume;
    addEventListener('pointerdown', (e) => (z = [e.clientX, e.clientY]), true);
    addEventListener(
      'pointerup',
      (e) => {
        klep = z && Math.hypot(e.clientX - z[0], e.clientY - z[1]) < 10;
        setTimeout(() => (klep = false));
      },
      true,
    );
    AudioContext.prototype.resume = function () {
      if (klep) smi.add(this);
      return smi.has(this) ? pust.call(this) : new Promise(() => {});
    };
    const Puv = AudioContext;
    window.AudioContext = class extends Puv {
      constructor(...a) {
        super(...a);
        this.suspend();
      }
    };
  }
  window.__zvuk = () => {
    if (!an) return { stav: 'nezaložen', db: -120, rezim: rezim.type };
    const x = new Float32Array(an.fftSize);
    an.getFloatTimeDomainData(x);
    const s = x.reduce((a, v) => a + v * v, 0) / x.length,
      slysi = an.context.state == 'running' && (!iphone || rezim.type == 'playback');
    return { stav: an.context.state, db: slysi ? Math.round(10 * Math.log10(s + 1e-12)) : -120, rezim: rezim.type };
  };
};
// otevření menu tlačítkem a tah prstem po táhle
const otevriMenu = async (p) => {
  const r = await p.locator('#pb').boundingBox();
  await p.touchscreen.tap(r.x + r.width / 2, r.y + r.height / 2);
  await p.waitForFunction(() => document.getElementById('pn').dataset.z == '0');
  await p.waitForTimeout(900);
};
const tah = async (p, id, a, b) => {
  const c = await p.context().newCDPSession(p),
    r = await p.locator('#' + id).boundingBox(),
    bod = (k) => [{ x: r.x + r.width * k, y: r.y + r.height / 2 }];
  await c.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: bod(a) });
  for (let i = 1; i <= 5; i++)
    await c.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: bod(a + ((b - a) * i) / 5) });
  await c.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
};
const slysi = (p, ms = 20000) => p.waitForFunction(() => __zvuk().db > -45, null, { polling: 250, timeout: ms });
const ticho = (p, ms) => p.waitForFunction(() => __zvuk().db < -60, null, { polling: 50, timeout: ms + 800 }); // okno odposlechu má 0,7 s
const tuk = async (p, co) => {
  const r = await p.locator(co).boundingBox();
  await p.touchscreen.tap(r.x + r.width / 2, r.y + r.height / 2);
};
const tlacitko = (p, l) => p.waitForSelector(`#film-zvuk[aria-label="${l}"]`, { state: 'visible' });
const rovno = (je, ma, co) => {
  if (je !== ma) throw Error(`${co}: ${je} místo ${ma}`);
};
const Z = [
  ['počítač, klávesa m', {}, (p) => p.keyboard.press('m')],
  ...[
    ['efekty', 'p_zv'],
    ['hudba', 'p_hu'],
  ].map(([n, id]) => [
    `iPhone, tah po táhle: ${n}`,
    { iphone: true },
    async (p) => {
      await otevriMenu(p);
      await tah(p, id, 0.05, 0.6);
      await slysi(p);
      await tah(p, id, 0.6, 0);
      await p.waitForFunction(() => __zvuk().stav == 'suspended' && __zvuk().rezim == 'auto', null, { polling: 250 });
      await tah(p, id, 0.05, 0.6);
    },
  ]),
  ['iPhone, uložené nastavení', { iphone: true, nast: { zvuk: 45, hudba: 45 } }, (p) => p.touchscreen.tap(195, 300)],
  [
    'film z menu na iPhonu hraje i bez zapnutého zvuku, jde ztlumit a po něm je zase ticho',
    { iphone: true },
    async (p) => {
      const uloz = () => p.evaluate(() => localStorage.getItem('utes-panel'));
      await otevriMenu(p);
      const pred = await uloz();
      await tuk(p, '#p_rez label[data-rezim=film]');
      await slysi(p);
      await p.touchscreen.tap(195, 200); // ukáže lištu
      await tlacitko(p, 'Vypnout zvuk');
      await tuk(p, '#film-zvuk');
      await ticho(p, 1200);
      await tlacitko(p, 'Zapnout zvuk');
      await tuk(p, '#film-zvuk');
      await slysi(p);
      await tuk(p, '#film-pauza');
      await ticho(p, 1200);
      await p.waitForFunction(() => __zvuk().stav == 'suspended' && __zvuk().rezim == 'auto', null, { polling: 100 });
      await tuk(p, '#film-pauza');
      await slysi(p);
      await tuk(p, '#film-konec');
      await p.waitForFunction(() => !REZISER.stav().bezi);
      await ticho(p, 6000);
      await p.waitForFunction(() => __zvuk().stav == 'suspended' && __zvuk().rezim == 'auto', null, { polling: 250 });
      rovno(await uloz(), pred, 'uložené nastavení');
      await tuk(p, '#pb');
      await p.waitForFunction(() => document.getElementById('pn').dataset.z == '0');
      await p.locator('#p_rez label[data-rezim=film]').click();
    },
  ],
  [
    'film z adresy na iPhonu: nabídka zvuku na začátku a první klepnutí ho pustí, nevypne',
    { iphone: true, adresa: '#film' },
    async (p) => {
      await p.waitForSelector('#film-tip', { state: 'visible' });
      rovno(await p.evaluate(() => __zvuk().db), -120, 'před klepnutím');
      await tuk(p, '#film-tip');
      await tlacitko(p, 'Vypnout zvuk'); // lišta se ukáže a za chvíli zase zmizí
      await slysi(p, 5000); // už vlny a vítr v úvodu, hudba začíná až po 16 s
      await p.waitForSelector('#film-tip', { state: 'hidden' });
    },
  ],
  [
    'film z adresy na iPhonu: tlačítko zvuku na liště napoprvé pouští',
    { iphone: true, adresa: '#film' },
    async (p) => {
      await p.waitForSelector('#film-tip', { state: 'visible' });
      await p.evaluate(() => (document.getElementById('film-ui').dataset.lista = '1')); // lišta bez klepnutí, které by zvuk pustilo
      await tlacitko(p, 'Zapnout zvuk');
      await tuk(p, '#film-zvuk');
      await tlacitko(p, 'Vypnout zvuk');
      await slysi(p);
    },
  ],
  [
    'film na počítači: klávesa m ztlumí film, útesu hráčovy hlasitosti nechá',
    { nast: { zvuk: 60, hudba: 0 }, adresa: '#film' },
    async (p) => {
      await p.waitForFunction(() => REZISER.stav().bezi);
      const pred = await p.evaluate(() => localStorage.getItem('utes-panel'));
      await p.keyboard.press('ArrowUp'); // první klávesa zvuk jen odblokuje
      await slysi(p);
      rovno(await p.evaluate(() => __hlas()), '0.6,0', 'hlasitosti ve filmu');
      await p.keyboard.press('m');
      await ticho(p, 1200);
      await p.keyboard.press('Escape');
      await p.waitForFunction(() => !REZISER.stav().bezi);
      rovno(await p.evaluate(() => __hlas()), '0.6,0', 'hlasitosti po filmu');
      rovno(await p.evaluate(() => localStorage.getItem('utes-panel')), pred, 'uložené nastavení');
    },
  ],
];
let zle = 0;
const b = await chromium.launch({
  args: PREP,
});
for (const [jm, o, f] of Z.filter(([n]) => !process.argv[2] || n.includes(process.argv[2]))) {
  const c = await b.newContext({ viewport: { width: 390, height: 700 }, hasTouch: true, locale: 'cs-CZ' }),
    p = await c.newPage(),
    ch = [];
  p.setDefaultTimeout(30000);
  p.on('pageerror', (e) => ch.push(e.message));
  try {
    await p.addInitScript(PRIPRAV, o);
    await p.goto(`http://localhost:${srv.address().port}/?webgl${o.adresa || ''}`);
    await p.waitForFunction(() => window.__sn && __sn() > 1, null, { polling: 200 });
    await f(p);
    await slysi(p);
    if (ch.length) throw Error(ch.join(' | '));
    console.log('OK   ', jm, (await p.evaluate(() => __zvuk())).db + ' dB');
  } catch (e) {
    zle++;
    console.log(
      'CHYBA',
      jm,
      e.message.split('\n')[0],
      ch.join(' | '),
      JSON.stringify(await p.evaluate(() => __zvuk()).catch(() => 0)),
    );
  }
  await c.close();
}
await b.close();
srv.close();
process.exit(zle ? 1 : 0);
