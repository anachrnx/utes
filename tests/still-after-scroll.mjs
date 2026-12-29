// Hlídá, že posouvání útes nikdy nepřekreslí: po zastavení kamery (kolečko, puštěný i držený prst) se nesmí změnit jediný bod.
// Čas stojí (#t=…) a ryby jsou vypnuté, takže každý rozdíl je překreslení. node tests/still-after-scroll.mjs [kolecko|prst|drzi ...]
// Potřebuje Playwright s Chromem a sestavený utes-web.html (npm run build)
import http from 'http';
import { createRequire } from 'module';
import { execSync } from 'child_process';
import { PREP, REZIM, ZAC, stranka } from './compare-renderers.mjs';
const req = createRequire(import.meta.url);
let chromium;
try {
  ({ chromium } = req('playwright'));
} catch (e) {
  ({ chromium } = req(execSync('npm root -g').toString().trim() + '/playwright'));
}
const F = Buffer.from(
    stranka().replace(
      'window.__jadro=',
      'window.__kam=()=>[pohyb,[...OKO],OBRAZY.filter(m=>m.hot).length,!!prace];window.__jadro=',
    ),
  ),
  srv = http.createServer((q, r) => {
    r.statusCode = /^\/(\?|$)/.test(q.url) ? 200 : 404;
    r.setHeader('content-type', 'text/html');
    r.end(r.statusCode == 200 ? F : '');
  });
await new Promise((r) => srv.listen(0, r));

async function jeden(jak) {
  const b = await chromium.launch({ args: PREP });
  try {
    const p = await b.newPage({ viewport: { width: 240, height: 180 } }),
      ch = [];
    p.setDefaultTimeout(6e5);
    p.on('pageerror', (e) => ch.push(e.message));
    await p.addInitScript(ZAC);
    await p.goto(`http://localhost:${srv.address().port}/?webgl&${REZIM}#t=20&stav=0&dni=60&bez=ryba0&mer=1&kam=0,-40`);
    await p.waitForFunction(() => window.__cekaj && __cekaj() && window.__kam, null, { polling: 100 });
    const krok = (n) =>
        p.evaluate(async (n) => {
          for (let i = 1; i < n; i++) await __krok();
          return (await __krok(true))[0];
        }, n),
      kam = () => p.evaluate(() => __kam()),
      prst = (t, y) =>
        p.evaluate(
          ([t, y]) => {
            dispatchEvent(new PointerEvent(t, { clientX: 120, clientY: y, isPrimary: true, bubbles: true }));
          },
          [t, y],
        );
    await krok(1);
    const y0 = (await kam())[1];
    if (jak == 'kolecko') await p.evaluate(() => dispatchEvent(new WheelEvent('wheel', { deltaY: 420 })));
    else {
      await prst('pointerdown', 150);
      // hned první tah přes 12 bodů: pomalý první snímek by se jinak vzal jako podržení prstu (420 ms skutečného času)
      for (let i = 2; i < 10; i++) {
        await prst('pointermove', 150 - i * 7);
        await krok(1);
      }
      if (jak == 'prst') await prst('pointerup', 87);
    }
    await krok(1);
    let n = 0;
    while ((await kam())[0] && n++ < 600) await krok(1);
    const [jede, y] = await kam(),
      a = await krok(1);
    let jine = 0;
    // mezitím se na pozadí chystají sousední obrazy a ani jejich dokončení nesmí být vidět
    for (let i = 0; i < 6; i++) {
      if ((await krok(12)) !== a) jine++;
    }
    const posun = Math.hypot(...y.map((v, i) => v - y0[i]));
    const ok = !jede && !jine && !ch.length && posun > 5;
    console.log(
      ok ? 'OK   ' : 'CHYBA',
      jak.padEnd(8),
      `posun ${posun.toFixed(1)}, zastavení po ${n} snímcích, změněných fotek ${jine}/6`,
      ch.join(' | '),
    );
    return ok;
  } finally {
    await b.close();
  }
}
const J = process.argv.slice(2).length ? process.argv.slice(2) : ['kolecko', 'prst', 'drzi'],
  V = await Promise.all(J.map((j) => jeden(j).catch((e) => console.log('CHYBA', j, e.message.slice(0, 300)))));
srv.close();
process.exit(V.every(Boolean) ? 0 : 1);
