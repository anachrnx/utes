// Ověří, že útes naběhne, i když se světlo nebo útes změní ještě během načítání: node tests/change-while-loading.mjs
// Nový obraz se prolíná až v běžící smyčce, takže načítání na něj nesmí čekat. Dřív se na WebGPU zaseklo navždy (scéna beleni).
// Potřebuje Playwright s Chromem a sestavený utes-web.html (npm run build).
import { createRequire } from 'module';
import { execSync } from 'child_process';
import http from 'http';
import fs from 'fs';
import { PREP } from './compare-renderers.mjs';
const req = createRequire(import.meta.url);
let chromium;
try {
  ({ chromium } = req('playwright'));
} catch (e) {
  ({ chromium } = req(execSync('npm root -g').toString().trim() + '/playwright'));
}
let S = fs.readFileSync(process.env.STRANKA || new URL('../utes-web.html', import.meta.url), 'utf8');
for (const [a, b] of [
  ['PEC = 4096', 'PEC = 512'],
  // požadavek uprostřed přípravy prvního obrazu, jako když přijde počasí
  ['for (let i = 0; pripravuj(); i++) {', "for (let i = 0; pripravuj(); i++) {if(i==3&&location.search.includes('pozde'))zadej(Ld,.3);"],
  ['requestAnimationFrame(smycka)})</script>', "window.__stav=()=>({jadro:gl.jadro||'WebGL2',snimku:SNIM,klid:!chci&&!PROL&&!(prace&&prace.klice),bel:EKV.bel});requestAnimationFrame(smycka)})</script>"],
]) {
  if (!S.includes(a)) throw Error('sestavení se změnilo: ' + a);
  S = S.replace(a, b);
}
const srv = http.createServer((q, r) => {
  r.statusCode = /^\/(\?|$)/.test(q.url) ? 200 : 404;
  r.setHeader('content-type', 'text/html');
  r.end(r.statusCode == 200 ? S : '');
});
await new Promise((r) => srv.listen(0, r));
const DEN = 'cas=2026-12-26T11:30:00&mraky=0&dni=60&mer=1';
let chyb = 0;
const b = await chromium.launch({ args: PREP });
try {
  await Promise.all(
    [
      ['WebGPU', 'pozde', DEN],
      ['WebGL2', 'webgl&pozde', DEN],
      ['WebGPU', '', DEN + '&zasah=otepleni&sila=1&zasdny=9'],
      ['WebGL2', 'webgl', DEN + '&zasah=otepleni&sila=1&zasdny=9'],
    ].map(async ([jadro, dotaz, h]) => {
      const p = await b.newPage({ viewport: { width: 480, height: 300 } }),
        ch = [];
      p.on('pageerror', (e) => ch.push(e.message));
      await p.goto(`http://localhost:${srv.address().port}/?${dotaz}#${h}`);
      // naběhne, kreslí a nový obraz se opravdu prolne
      const ok = await p
          .waitForFunction(() => window.__stav && __stav().snimku > 5 && __stav().klid, null, { polling: 200, timeout: 25000 })
          .then(() => true, () => false),
        s = await p.evaluate(() => window.__stav && __stav()),
        dobre = ok && s.jadro == jadro && !ch.length && (!h.includes('zasah') || s.bel > 0.5);
      if (!dobre) chyb++;
      console.log(dobre ? 'ok   ' : 'CHYBA', jadro, h.includes('zasah') ? 'oteplení z adresy' : 'světlo během načítání', s ? JSON.stringify(s) : 'nenaběhl', ch.join(' | '));
    }),
  );
} finally {
  await b.close();
  srv.close();
}
process.exit(chyb ? 1 : 0);
