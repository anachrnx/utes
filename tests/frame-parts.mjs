// Ověří, že zpráva z ?roury a ?vykon řekne, co běželo v dlouhém snímku.
// Uměle zdrží odeslání grafice, kód mimo hru a změnu světla a hledá je ve zkopírované zprávě.
// Potřebuje Playwright s Chromem a sestavený utes-web.html (npm run build): node tests/frame-parts.mjs
import { createRequire } from 'module';
import { execSync } from 'child_process';
import http from 'http';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { PREP } from './compare-renderers.mjs';

const req = createRequire(import.meta.url);
let chromium;
try {
  ({ chromium } = req('playwright'));
} catch (e) {
  ({ chromium } = req(execSync('npm root -g').toString().trim() + '/playwright'));
}
const K = 'requestAnimationFrame(smycka)})</script>',
  zdroj = fs.readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), '../utes-web.html'), 'utf8');
if (!zdroj.includes(K) || !zdroj.includes('PEC = 4096')) throw Error('sestavení se změnilo');
const F = Buffer.from(
  zdroj
    .replace('PEC = 4096', 'PEC = 512')
    .replace(K, `window.__t={sn:()=>SNIM,noc:()=>{ROZD+=12*3600e3;SVIT=1;noveSvetlo(0.2)},casti:()=>!!CASTI};` + K),
);
const srv = http.createServer((q, r) => {
  r.statusCode = /^\/(\?|$)/.test(q.url) ? 200 : 404;
  r.setHeader('content-type', 'text/html');
  r.end(r.statusCode == 200 ? F : '');
});
await new Promise((r) => srv.listen(0, r));

// spustí se dřív než hra, takže zdržení leží uvnitř jejího měření
const HAK = () => {
  const cekej = (ms) => {
    const t = performance.now();
    while (performance.now() - t < ms);
  };
  let zdrz = 0;
  if (window.GPUQueue) {
    const s0 = GPUQueue.prototype.submit;
    GPUQueue.prototype.submit = function (...a) {
      if (zdrz) cekej(zdrz);
      zdrz = 0;
      return s0.apply(this, a);
    };
    window.__puvodniSubmit = GPUQueue.prototype.submit;
  }
  const st = window.setTimeout.bind(window);
  window.__zdrzGrafiku = (ms) => (zdrz = ms);
  window.__zdrzMimo = (ms) => st(() => cekej(ms), 0);
  Object.defineProperty(navigator, 'clipboard', { value: { writeText: async (t) => (window.__zprava = t) } });
};

let zle = 0;
const over = (jm, ok, co = '') => {
  console.log(`${ok ? 'ok   ' : 'CHYBA'} ${jm}${ok || !co ? '' : ': ' + co}`);
  if (!ok) zle++;
};
const b = await chromium.launch({ args: PREP });
const otevri = async (dotaz) => {
  const p = await (await b.newContext({ locale: 'cs-CZ', viewport: { width: 320, height: 200 } })).newPage(),
    ch = [];
  p.setDefaultTimeout(100000);
  p.on('pageerror', (e) => ch.push(e.message));
  await p.addInitScript(HAK);
  await p.goto(`http://localhost:${srv.address().port}/${dotaz}#cas=2026-12-26T11:30:00&mraky=0&dni=60`);
  await p.waitForFunction(() => window.__t && __t.sn() > 8, null, { polling: 100 });
  return { p, ch };
};
// dlouhé snímky ze zprávy: [délka, rozbor]
const snimky = (z) =>
  [...z.matchAll(/^ {2}\+[\d.]+s: (\d+) ms.*\n( {6}výpočet .*)$/gm)].map((m) => {
    const [, js, casti, stalo] = m[2].match(/výpočet (\d+) ms \((.*?)\) \| hlavní vlákno stálo (\d+) ms/);
    return { ms: +m[1], js: +js, casti, stalo: +stalo, text: m[2] };
  });
const zkus = async (dotaz, kopie) => {
  const { p, ch } = await otevri(dotaz);
  if (dotaz == '?vykon') await p.click('#vykon-b'); // měří minutu
  await p.evaluate(() => __zdrzGrafiku(700));
  await p.waitForTimeout(2000);
  await p.evaluate(() => __zdrzMimo(900));
  await p.waitForTimeout(2000);
  await p.evaluate(() => __t.noc());
  await p.waitForTimeout(1000);
  await p.evaluate(() => __zdrzGrafiku(600));
  await p.waitForTimeout(1500);
  if (dotaz == '?vykon') await p.waitForFunction(() => !document.getElementById('vykon-b').disabled);
  await p.click(kopie);
  await p.waitForFunction(() => window.__zprava);
  const z = await p.evaluate(() => __zprava),
    S = snimky(z);
  if (process.env.UKAZ) console.log(z);
  over(dotaz + ' běží na WebGPU', /WebGPU/.test(z));
  over(
    dotaz + ' pojmenuje zdržení uvnitř hry',
    S.some((s) => s.ms >= 650 && /^odeslání grafice (6[5-9]\d|[789]\d\d)/.test(s.casti)),
    z,
  );
  over(
    dotaz + ' pozná stání mimo kód hry',
    S.some((s) => s.ms >= 850 && s.stalo >= 850 && s.js < s.ms - 700),
    z,
  );
  over(
    dotaz + ' řekne, jak dlouho předtím se změnilo světlo',
    S.some((s) => /odeslání grafice [5-9]\d\d/.test(s.casti) && /od světla [0-3]\.\d s/.test(s.text)),
    z,
  );
  over(dotaz + ' má průměr a počty změn', /Průměrný snímek: výpočet [\d.]+ ms, grafika [\d.]+ ms \| změn světla [1-9]/.test(z), z);
  over(dotaz + ' popíše kameru', S.length > 0 && S.every((s) => /dílů \d+ \| kamera: pohyb [01], prstů \d, volná [01], čeká [01] \|/.test(s.text)), z);
  over(dotaz + ' bez chyb stránky', !ch.length, ch.join(' | '));
  await p.context().close();
};
const bez = async () => {
  const { p, ch } = await otevri('');
  const r = await p.evaluate(() => [__t.casti(), !window.GPUQueue || GPUQueue.prototype.submit === __puvodniSubmit]);
  over('bez parametru v adrese se nic neměří', !r[0] && r[1] && !ch.length, JSON.stringify(r) + ch.join(' | '));
  await p.context().close();
};
for (const r of await Promise.allSettled([zkus('?roury', '#rm-k'), bez(), zkus('?vykon', '#vykon-k')])) if (r.reason) over('běh testu', false, r.reason.message);
await b.close();
srv.close();
process.exit(zle ? 1 : 0);
