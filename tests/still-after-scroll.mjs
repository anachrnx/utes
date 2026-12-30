// Watches that moving never redraws the reef: after the camera stops (wheel, a released or held finger) not a single pixel may change.
// Time stands (#t=…) and fish are off, so every difference is a redraw. node tests/still-after-scroll.mjs [wheel|finger|holds ...]
// Needs Playwright with Chrome and a built utes-web.html (npm run build)
import http from 'http';
import { chromium } from './browser-pool.mjs';
import { PREP, MODE, BEGIN, page } from './compare-renderers.mjs';
const F = Buffer.from(
    page().replace(
      'window.__engine=',
      'window.__where=()=>[motionActive,[...EYE],PICTURES.filter(m=>m.hot).length,!!workNow];window.__engine=',
    ),
  ),
  srv = http.createServer((q, r) => {
    r.statusCode = /^\/(\?|$)/.test(q.url) ? 200 : 404;
    r.setHeader('content-type', 'text/html');
    r.end(r.statusCode == 200 ? F : '');
  });
await new Promise((r) => srv.listen(0, r));

async function one(how) {
  const b = await chromium.launch({ args: PREP });
  try {
    const p = await b.newPage({ viewport: { width: 240, height: 180 } }),
      ch = [];
    p.setDefaultTimeout(6e5);
    p.on('pageerror', (e) => ch.push(e.message));
    await p.addInitScript(BEGIN);
    await p.goto(
      `http://localhost:${srv.address().port}/?webgl&${MODE}#t=20&state=0&days=60&without=fish0&scale=1&at=0,-40`,
    );
    await p.waitForFunction(() => window.__wait && __wait() && window.__where, null, { polling: 100 });
    const step = (n) =>
        p.evaluate(async (n) => {
          for (let i = 1; i < n; i++) await __step();
          return (await __step(true))[0];
        }, n),
      whereTo = () => p.evaluate(() => __where()),
      finger = (t, y) =>
        p.evaluate(
          ([t, y]) => {
            dispatchEvent(new PointerEvent(t, { clientX: 120, clientY: y, isPrimary: true, bubbles: true }));
          },
          [t, y],
        );
    await step(1);
    const y0 = (await whereTo())[1];
    if (how == 'wheel') await p.evaluate(() => dispatchEvent(new WheelEvent('wheel', { deltaY: 420 })));
    else {
      await finger('pointerdown', 150);
      // the first drag right over 12 pixels: a slow first frame would otherwise be taken as holding the finger (420 ms of real time)
      for (let i = 2; i < 10; i++) {
        await finger('pointermove', 150 - i * 7);
        await step(1);
      }
      if (how == 'finger') await finger('pointerup', 87);
    }
    await step(1);
    let n = 0;
    while ((await whereTo())[0] && n++ < 600) await step(1);
    const [moves, y] = await whereTo(),
      a = await step(1);
    let diffPercent = 0;
    // meanwhile the neighbouring pictures are prepared in the background and finishing them must not be visible either
    for (let i = 0; i < 6; i++) {
      if ((await step(12)) !== a) diffPercent++;
    }
    const shift = Math.hypot(...y.map((v, i) => v - y0[i]));
    const ok = !moves && !diffPercent && !ch.length && shift > 5;
    console.log(
      ok ? 'OK   ' : 'ERROR',
      how.padEnd(8),
      `shift ${shift.toFixed(1)}, stop after ${n} frames, changed photos ${diffPercent}/6`,
      ch.join(' | '),
    );
    return ok;
  } finally {
    await b.close();
  }
}
const J = process.argv.slice(2).length ? process.argv.slice(2) : ['wheel', 'finger', 'holds'],
  V = await Promise.all(J.map((j) => one(j).catch((e) => console.log('ERROR', j, e.message.slice(0, 300)))));
srv.close();
process.exit(V.every(Boolean) ? 0 : 1);
