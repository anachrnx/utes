// Watches the free camera by touch: zooming out does not show undrawn places, turning and zooming in never throw it above the surface,
// the camera does not run away into the distance and can be brought back from the surface. node tests/free-camera.mjs (needs Playwright and npm run build)
import fs from 'fs';
import http from 'http';
import { chromium } from './browser-pool.mjs';
import { PREP } from './compare-renderers.mjs';
const HOOK = 'requestAnimationFrame(mainLoop)})</script>',
  S = fs.readFileSync('utes-web.html', 'utf8');
if (!S.includes(HOOK)) throw Error('the build has changed');
const F = Buffer.from(
    S.replace(
      HOOK,
      `window.__k=()=>{const v=layers().at(-1);return{y:EYE[1],z:EYE[2],d:FREE_DIST||79,picture:v&&v.a.pose?Math.max(v.a.pose.d,v.za?v.b.pose.d:0):0,overscan:OVERLAP[0]}};` +
        `window.__original=()=>({waits:standing,remaining:Math.abs(whereTo.cx-whereTo.x)*50+Math.abs(whereTo.cy-whereTo.y)});window.__send=(y)=>{whereTo.cy=y};` +
        HOOK,
    ),
  ),
  srv = http.createServer((q, r) => {
    r.statusCode = /^\/(\?|$)/.test(q.url) ? 200 : 404;
    r.setHeader('content-type', 'text/html');
    r.end(r.statusCode == 200 ? F : '');
  });
await new Promise((r) => srv.listen(0, r));
let errorCount = 0;
const over = (kind, ok, what = '') => {
  console.log(`${ok ? 'ok   ' : 'ERROR'} ${kind}${what ? ': ' + what : ''}`);
  if (!ok) errorCount++;
};
const b = await chromium.launch({ args: PREP });
try {
  const c = await b.newContext({ viewport: { width: 466, height: 678 }, hasTouch: true, isMobile: true }),
    p = await c.newPage(),
    ch = [];
  p.on('pageerror', (e) => ch.push(e.message));
  await p.goto(`http://localhost:${srv.address().port}/#state=0&days=60&panel=1`);
  await p.waitForFunction(() => window.__k, null, { polling: 200 });
  await p.waitForTimeout(4000);
  const s = await c.newCDPSession(p),
    T = (type, pts) =>
      s.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([x, y], id) => ({ x, y, id })) }),
    K = () => p.evaluate(() => __k()),
    calm = (ms) => p.waitForTimeout(ms),
    pull = async (x0, y0, x1, y1) => {
      await T('touchStart', [[x0, y0]]);
      for (let i = 1; i <= 12; i++) {
        await T('touchMove', [[x0 + ((x1 - x0) * i) / 12, y0 + ((y1 - y0) * i) / 12]]);
        await calm(16);
      }
      await calm(80);
      await T('touchEnd', []);
    },
    fingers = async (a, z, short = 10) => {
      const m = (d) => [
        [233, 340 - d / 2],
        [233, 340 + d / 2],
      ];
      await T('touchStart', [m(a)[0]]);
      await T('touchStart', m(a));
      for (let i = 1; i <= short; i++) {
        await T('touchMove', m(a + ((z - a) * i) / short));
        await calm(16);
      }
      await T('touchEnd', []);
    };
  // zooming out: the shot never exceeds the finished picture; under the sharp picture the whole reef is a backup, it counts too
  await p.evaluate(() => {
    window.__l = [];
    const t0 = performance.now(),
      f = () => {
        __l.push(__k());
        if (performance.now() - t0 < 4500) requestAnimationFrame(f);
      };
    f();
  });
  await fingers(500, 120, 12);
  await calm(4700);
  const l = (await p.evaluate(() => __l)).filter((x) => x.picture > 0),
    best = Math.max(...l.map((x) => (x.d * x.overscan) / x.picture));
  over(
    'when zooming out the camera does not outrun the drawn picture',
    l.length > 20 && best <= 1.03,
    `at most ${best.toFixed(2)}, frames ${l.length}`,
  );
  over('zooming out reaches the whole reef', l.at(-1).d > 200, `${l.at(-1).d.toFixed(0)} cm`);
  // diagonal turning and zooming
  let maxY = -1e9,
    maxD = 0;
  for (let i = 0; i < 6; i++) {
    await pull(150 + i * 10, 300, 320, 300 + i * 14);
    await pull(320, 400 - i * 20, 140, 330);
    await fingers(200, 480, 8);
    await calm(450);
    const k = await K();
    maxY = Math.max(maxY, k.y);
    maxD = Math.max(maxD, k.d);
    await fingers(480, 160, 8);
    await calm(450);
  }
  over(
    'turning and zooming do not throw the camera above the surface',
    maxY < 60,
    `at most ${maxY.toFixed(0)} cm, surface 74`,
  );
  over('the camera does not run away into the distance', maxD < 300, `${maxD.toFixed(0)} cm`);
  // up on purpose and back again
  await fingers(150, 500);
  await calm(900);
  for (let i = 0; i < 10; i++) {
    await pull(230, 200, 230, 560);
    await calm(220);
  }
  const top = await K();
  for (let i = 0; i < 3; i++) {
    await pull(230, 560, 230, 300);
    await calm(350);
  }
  const below = await K();
  over('a repeated drag brings the camera above the surface', top.y > 75, `${top.y.toFixed(0)} cm`);
  over('three drags the opposite way return it under water', below.y < 50, `${below.y.toFixed(0)} cm`);
  // The original camera under the free one must not stay on its way: the game would keep waiting for a picture and draw extra parts in every frame.
  // Every case has its own page, the free camera does not turn off once it is on.
  const fromRun = await Promise.all(
    ['a second finger in the middle of a drag', 'a target set from the panel'].map(async (kind, i) => {
      const c2 = await b.newContext({ viewport: { width: 382, height: 580 }, hasTouch: true, isMobile: true }),
        q = await c2.newPage();
      q.on('pageerror', (e) => ch.push(e.message));
      await q.goto(`http://localhost:${srv.address().port}/#state=0&days=60&panel=1`);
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
      await D('touchStart', [
        [x, y],
        [x, y + 150],
      ]);
      for (let n = 1; n <= 8; n++) {
        await D('touchMove', [
          [x, y],
          [x, y + 150 + n * 6],
        ]);
        await q.waitForTimeout(16);
      }
      await D('touchEnd', []);
      if (i) await q.evaluate(() => __send(-108));
      await q.waitForTimeout(3000);
      const r = { kind, ...(await q.evaluate(() => __original())) };
      await c2.close();
      return r;
    }),
  );
  for (const r of fromRun)
    over(
      `${r.kind}: the game waits for nothing`,
      !r.waits && r.remaining < 0.1,
      `waits ${r.waits}, left ${r.remaining.toFixed(1)}`,
    );
  over('no errors on the page', !ch.length, ch.slice(0, 2).join(' | '));
} finally {
  await b.close();
  srv.close();
}
process.exit(errorCount ? 1 : 0);
