// Checks that the reef starts even when the light or the reef changes while loading: node tests/change-while-loading.mjs
// A new picture fades in only in a running loop, so loading must not wait for it. It used to hang forever on WebGPU (the bleaching scene).
// Needs Playwright with Chrome and a built utes-web.html (npm run build).
import http from 'http';
import fs from 'fs';
import { chromium } from './browser-pool.mjs';
import { PREP } from './compare-renderers.mjs';
let S = fs.readFileSync(process.env.PAGE || new URL('../utes-web.html', import.meta.url), 'utf8');
for (const [a, b] of [
  ['BAKE = 4096', 'BAKE = 512'],
  // a request in the middle of preparing the first picture, as when weather arrives
  ['for (let i = 0; preparing(); i++) {', "for (let i = 0; preparing(); i++) {if(i==3&&location.search.includes('late'))submitDraw(Ld,.3);"],
  ['requestAnimationFrame(mainLoop)})</script>', "window.__state=()=>({engine:gl.engine||'WebGL2',frameCount:FRAME_NO,calm:!wanted&&!CROSSFADE&&!(workNow&&workNow.keys),bleach:ECO_VIEW.bleach});requestAnimationFrame(mainLoop)})</script>"],
]) {
  if (!S.includes(a)) throw Error('the build has changed: ' + a);
  S = S.replace(a, b);
}
const srv = http.createServer((q, r) => {
  r.statusCode = /^\/(\?|$)/.test(q.url) ? 200 : 404;
  r.setHeader('content-type', 'text/html');
  r.end(r.statusCode == 200 ? S : '');
});
await new Promise((r) => srv.listen(0, r));
const DAY = 'time=2026-12-26T11:30:00&clouds=0&days=60&scale=1';
let errorCount = 0;
const b = await chromium.launch({ args: PREP });
try {
  await Promise.all(
    [
      ['WebGPU', 'late', DAY],
      ['WebGL2', 'webgl&late', DAY],
      ['WebGPU', '', DAY + '&disturbance=warming&power=1&disturbanceDays=9'],
      ['WebGL2', 'webgl', DAY + '&disturbance=warming&power=1&disturbanceDays=9'],
    ].map(async ([engine, question, h]) => {
      const p = await b.newPage({ viewport: { width: 480, height: 300 } }),
        ch = [];
      p.on('pageerror', (e) => ch.push(e.message));
      await p.goto(`http://localhost:${srv.address().port}/?${question}#${h}`);
      // it starts, draws and the new picture really fades in
      const ok = await p
          .waitForFunction(() => window.__state && __state().frameCount > 5 && __state().calm, null, { polling: 200, timeout: 25000 })
          .then(() => true, () => false),
        s = await p.evaluate(() => window.__state && __state()),
        good = ok && s.engine == engine && !ch.length && (!h.includes('disturbance') || s.bleach > 0.5);
      if (!good) errorCount++;
      console.log(good ? 'ok   ' : 'ERROR', engine, h.includes('disturbance') ? 'warming from the address' : 'light while loading', s ? JSON.stringify(s) : 'did not start', ch.join(' | '));
    }),
  );
} finally {
  await b.close();
  srv.close();
}
process.exit(errorCount ? 1 : 0);
