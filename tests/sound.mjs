// Ověří, že hudba i efekty opravdu jdou na výstup: node tests/sound.mjs (po npm run build)
// Část názvu scénáře jako parametr spustí jen ten: node tests/sound.mjs hudba
// iPhone se jen napodobuje: zvuk smí pustit klepnutí, ne tah, a bez režimu „playback“ ho umlčí tichý režim.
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
  if (u == '/') {
    t = t.toString();
    for (const [a, b] of [
      [/<div id="nacitani"[\s\S]*?<\/div>/, ''],
      ['PEC = 4096', 'PEC = 256'],
      ['const TW = D.kuze || 1536,', 'const TW = 256,'],
      ['const x = tex(1024, 1024,', 'const x = tex(256, 256,'],
      ['gl.viewport(0, 0, 1024, 1024);', 'gl.viewport(0, 0, 256, 256);'],
      [
        'requestAnimationFrame(smycka)})</script>',
        'window.__sn=()=>SNIM;requestAnimationFrame(smycka)})</script>',
      ],
    ]) {
      const n = t.replace(a, b);
      if (n == t) throw Error('sestavení se změnilo: ' + a);
      t = n;
    }
  }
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
const slysi = (p) => p.waitForFunction(() => __zvuk().db > -45, null, { polling: 250, timeout: 20000 });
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
];
let zle = 0;
const b = await chromium.launch({
  args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--ignore-gpu-blocklist'],
});
for (const [jm, o, f] of Z.filter(([n]) => !process.argv[2] || n.includes(process.argv[2]))) {
  const c = await b.newContext({ viewport: { width: 390, height: 700 }, hasTouch: true }),
    p = await c.newPage(),
    ch = [];
  p.setDefaultTimeout(30000);
  p.on('pageerror', (e) => ch.push(e.message));
  try {
    await p.addInitScript(PRIPRAV, o);
    await p.goto(`http://localhost:${srv.address().port}/?webgl`);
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
