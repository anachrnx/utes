// Hlídá volnou kameru na dotyku: oddálení neukáže nevykreslená místa, otáčení a přiblížení nikdy nevyhodí nad hladinu,
// kamera neuteče do dálky a z hladiny se dá vrátit. node tests/free-camera.mjs (potřebuje Playwright a npm run build)
import fs from 'fs';
import http from 'http';
import { createRequire } from 'module';
import { execSync } from 'child_process';
import { PREP } from './compare-renderers.mjs';
const req = createRequire(import.meta.url);
let chromium;
try {
  ({ chromium } = req('playwright'));
} catch (e) {
  ({ chromium } = req(execSync('npm root -g').toString().trim() + '/playwright'));
}
const HAK = 'requestAnimationFrame(smycka)})</script>',
  S = fs.readFileSync('utes-web.html', 'utf8');
if (!S.includes(HAK)) throw Error('sestavení se změnilo');
const F = Buffer.from(
    S.replace(
      HAK,
      `window.__k=()=>{const v=vrstvy().at(-1);return{y:OKO[1],z:OKO[2],d:VOLNA_VZ||79,obraz:v&&v.a.poza?v.a.poza.d:0,presah:PRESAH[0]}};` +
        `window.__puvodni=()=>({ceka:stoji,zbyva:Math.abs(kam.cx-kam.x)*50+Math.abs(kam.cy-kam.y)});window.__posli=(y)=>{kam.cy=y};` + HAK,
    ),
  ),
  srv = http.createServer((q, r) => {
    r.statusCode = /^\/(\?|$)/.test(q.url) ? 200 : 404;
    r.setHeader('content-type', 'text/html');
    r.end(r.statusCode == 200 ? F : '');
  });
await new Promise((r) => srv.listen(0, r));
let chyb = 0;
const over = (jm, ok, co = '') => {
  console.log(`${ok ? 'ok   ' : 'CHYBA'} ${jm}${co ? ': ' + co : ''}`);
  if (!ok) chyb++;
};
const b = await chromium.launch({ args: PREP });
try {
  const c = await b.newContext({ viewport: { width: 466, height: 678 }, hasTouch: true, isMobile: true }),
    p = await c.newPage(),
    ch = [];
  p.on('pageerror', (e) => ch.push(e.message));
  await p.goto(`http://localhost:${srv.address().port}/#stav=0&dni=60&panel=1`);
  await p.waitForFunction(() => window.__k, null, { polling: 200 });
  await p.waitForTimeout(4000);
  const s = await c.newCDPSession(p),
    T = (type, pts) => s.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([x, y], id) => ({ x, y, id })) }),
    K = () => p.evaluate(() => __k()),
    klid = (ms) => p.waitForTimeout(ms),
    tah = async (x0, y0, x1, y1) => {
      await T('touchStart', [[x0, y0]]);
      for (let i = 1; i <= 12; i++) {
        await T('touchMove', [[x0 + ((x1 - x0) * i) / 12, y0 + ((y1 - y0) * i) / 12]]);
        await klid(16);
      }
      await klid(80);
      await T('touchEnd', []);
    },
    prsty = async (a, z, kr = 10) => {
      const m = (d) => [
        [233, 340 - d / 2],
        [233, 340 + d / 2],
      ];
      await T('touchStart', [m(a)[0]]);
      await T('touchStart', m(a));
      for (let i = 1; i <= kr; i++) {
        await T('touchMove', m(a + ((z - a) * i) / kr));
        await klid(16);
      }
      await T('touchEnd', []);
    };
  // oddálení: záběr nikdy nepřesáhne hotový obraz
  await p.evaluate(() => {
    window.__l = [];
    const t0 = performance.now(),
      f = () => {
        __l.push(__k());
        if (performance.now() - t0 < 4500) requestAnimationFrame(f);
      };
    f();
  });
  await prsty(500, 120, 12);
  await klid(4700);
  const l = (await p.evaluate(() => __l)).filter((x) => x.obraz > 0),
    nej = Math.max(...l.map((x) => (x.d * x.presah) / x.obraz));
  over('při oddálení kamera nepředběhne vykreslený obraz', l.length > 20 && nej <= 1.03, `nejvíc ${nej.toFixed(2)}, snímků ${l.length}`);
  over('oddálení dojede na celý útes', l.at(-1).d > 200, `${l.at(-1).d.toFixed(0)} cm`);
  // šikmé otáčení a přibližování
  let maxY = -1e9,
    maxD = 0;
  for (let i = 0; i < 6; i++) {
    await tah(150 + i * 10, 300, 320, 300 + i * 14);
    await tah(320, 400 - i * 20, 140, 330);
    await prsty(200, 480, 8);
    await klid(450);
    const k = await K();
    maxY = Math.max(maxY, k.y);
    maxD = Math.max(maxD, k.d);
    await prsty(480, 160, 8);
    await klid(450);
  }
  over('otáčení a přibližování nevyhodí kameru nad hladinu', maxY < 60, `nejvýš ${maxY.toFixed(0)} cm, hladina 74`);
  over('kamera neuteče do dálky', maxD < 300, `${maxD.toFixed(0)} cm`);
  // schválně nahoru a zase zpátky
  await prsty(150, 500);
  await klid(900);
  for (let i = 0; i < 10; i++) {
    await tah(230, 200, 230, 560);
    await klid(220);
  }
  const nahore = await K();
  for (let i = 0; i < 3; i++) {
    await tah(230, 560, 230, 300);
    await klid(350);
  }
  const dole = await K();
  over('opakovaný tah vynoří kameru nad hladinu', nahore.y > 75, `${nahore.y.toFixed(0)} cm`);
  over('tři tahy opačně ji vrátí pod vodu', dole.y < 50, `${dole.y.toFixed(0)} cm`);
  // Původní kamera pod volnou nesmí zůstat na cestě: hra by dál čekala na obraz a v každém snímku kreslila díly navíc.
  // Každý případ má vlastní stránku, volná kamera se po zapnutí už nevypíná.
  const zBehu = await Promise.all(
    ['druhý prst uprostřed tahu', 'cíl zadaný z panelu'].map(async (jm, i) => {
      const c2 = await b.newContext({ viewport: { width: 382, height: 580 }, hasTouch: true, isMobile: true }),
        q = await c2.newPage();
      q.on('pageerror', (e) => ch.push(e.message));
      await q.goto(`http://localhost:${srv.address().port}/#stav=0&dni=60&panel=1`);
      await q.waitForFunction(() => window.__k, null, { polling: 200 });
      await q.waitForTimeout(3000);
      const s2 = await c2.newCDPSession(q),
        D = (type, pts) =>
          s2.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([x, y], id) => ({ x, y, id })) });
      let x = 300,
        y = 480;
      await D('touchStart', [[x, y]]);
      if (!i)
        for (let n = 0; n < 6; n++) {
          await D('touchMove', [[(x -= 22), (y -= 60)]]);
          await q.waitForTimeout(12);
        }
      await D('touchStart', [[x, y], [x, y + 150]]);
      for (let n = 1; n <= 8; n++) {
        await D('touchMove', [[x, y], [x, y + 150 + n * 6]]);
        await q.waitForTimeout(16);
      }
      await D('touchEnd', []);
      if (i) await q.evaluate(() => __posli(-108));
      await q.waitForTimeout(3000);
      const r = { jm, ...(await q.evaluate(() => __puvodni())) };
      await c2.close();
      return r;
    }),
  );
  for (const r of zBehu)
    over(`${r.jm}: hra na nic nečeká`, !r.ceka && r.zbyva < 0.1, `čeká ${r.ceka}, zbývá ${r.zbyva.toFixed(1)}`);
  over('bez chyb na stránce', !ch.length, ch.slice(0, 2).join(' | '));
} finally {
  await b.close();
  srv.close();
}
process.exit(chyb ? 1 : 0);
