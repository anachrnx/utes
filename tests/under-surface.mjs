// Těsně pod hladinou nesmí být vidět zubatý okraj útesu, který sahá nad vodu: node tests/under-surface.mjs
// Nad obzorem je jen hladina a paprsky, obojí měkké. Ostrý skok mezi sousedními body tam znamená prosvítající okraj sítě.
import { createRequire } from 'module';
import http from 'http';
import { SCENY, ZAC, PREP, stranka } from './compare-renderers.mjs';
const { chromium } = createRequire(import.meta.url)('playwright');
const F = Buffer.from(stranka()),
  srv = http.createServer((q, r) => {
    r.setHeader('content-type', 'text/html');
    r.end(/^\/(\?|$)/.test(q.url) ? F : '');
  });
await new Promise((r) => srv.listen(0, r));
const b = await chromium.launch({ args: PREP });
let spatne = 0;
for (const vyska of [-1.8, -4, -7]) {
  const p = await b.newPage({ viewport: { width: 960, height: 600 } });
  await p.addInitScript(ZAC);
  await p.goto(`http://localhost:${srv.address().port}/?webgl#${SCENY.podhladinou.h.replace('-1.8', vyska)}&mer=1`);
  await p.waitForFunction(() => window.__cekaj && __cekaj() && window.__stav, null, { polling: 100 });
  const skok = await p.evaluate(async () => {
    let f;
    for (let i = 1; i <= 3; i++) f = (await __krok(i == 3))[0];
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
    // hrana drží rozdíl po obou stranách, drobná světlá částečka ve vodě ne
    for (let y = 0; y < h; y++)
      for (let x = 7; x < w - 7; x++)
        for (let k = 0; k < 3; k++) {
          let n = 255;
          for (let r = 1; r < 8; r++) n = Math.min(n, Math.abs(d[(y * w + x + r) * 4 + k] - d[(y * w + x - r) * 4 + k]));
          m = Math.max(m, n);
        }
    return m;
  });
  const ok = skok <= 8;
  if (!ok) spatne++;
  console.log(`${ok ? 'OK   ' : 'CHYBA'} ${-vyska} cm pod hladinou: největší skok jasu vedle sebe ${skok} (nejvýš 8)`);
  await p.close();
}
await b.close();
srv.close();
process.exit(spatne ? 1 : 0);
