// Just below the surface the jagged edge of the reef that reaches above the water must not be visible: node tests/under-surface.mjs
// Above the horizon there is only the surface and rays, both soft. A sharp jump between neighbouring pixels means the edge of the mesh shows through.
import { chromium } from './browser-pool.mjs';
import http from 'http';
import { SCENES, BEGIN, PREP, page } from './compare-renderers.mjs';
const F = Buffer.from(page()),
  srv = http.createServer((q, r) => {
    r.setHeader('content-type', 'text/html');
    r.end(/^\/(\?|$)/.test(q.url) ? F : '');
  });
await new Promise((r) => srv.listen(0, r));
const b = await chromium.launch({ args: PREP });
let wrong = 0;
for (const heightOf of [-1.8, -4, -7]) {
  const p = await b.newPage({ viewport: { width: 960, height: 600 } });
  await p.addInitScript(BEGIN);
  await p.goto(`http://localhost:${srv.address().port}/?webgl#${SCENES.underSurface.h.replace('-1.8', heightOf)}&scale=1`);
  await p.waitForFunction(() => window.__wait && __wait() && window.__state, null, { polling: 100 });
  const jump = await p.evaluate(async () => {
    let f;
    for (let i = 1; i <= 3; i++) f = (await __step(i == 3))[0];
    const o = new Image();
    o.src = f;
    await o.decode();
    const c = document.createElement('canvas');
    c.width = o.width;
    c.height = o.height;
    const x = c.getContext('2d');
    x.drawImage(o, 0, 0);
    const w = o.width,
      h = Math.round(o.height * 0.5),
      d = x.getImageData(0, 0, w, h).data;
    let m = 0;
    // an edge keeps the difference on both sides, a small bright particle in the water does not
    for (let y = 0; y < h; y++)
      for (let x = 7; x < w - 7; x++)
        for (let k = 0; k < 3; k++) {
          let n = 255;
          for (let r = 1; r < 8; r++) n = Math.min(n, Math.abs(d[(y * w + x + r) * 4 + k] - d[(y * w + x - r) * 4 + k]));
          m = Math.max(m, n);
        }
    return m;
  });
  const ok = jump <= 8;
  if (!ok) wrong++;
  console.log(`${ok ? 'OK   ' : 'ERROR'} ${-heightOf} cm below the surface: largest jump of brightness side by side ${jump} (at most 8)`);
  await p.close();
}
await b.close();
srv.close();
process.exit(wrong ? 1 : 0);
