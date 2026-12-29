// Velké zvíře přes celý obraz: node tests/big-fish.mjs (po npm run build)
// 1) Na jemném displeji je obraz širší než plátno ryb (1700 bodů). Kanic i manta musí být celí, tedy stejní jako na hrubém displeji.
// 2) Ježovka na skále za kanicem se nesmí nakreslit přes něj.
import { createRequire } from 'module';
import { execSync } from 'child_process';
import http from 'http';
import fs from 'fs';
import { PREP, ZAC, stranka } from './compare-renderers.mjs';

const req = createRequire(import.meta.url);
let chromium;
try {
  ({ chromium } = req('playwright'));
} catch (e) {
  ({ chromium } = req(execSync('npm root -g').toString().trim() + '/playwright'));
}
const FILM = JSON.parse(fs.readFileSync(new URL('../data/film-scripts.json', import.meta.url), 'utf8')).scenare.find(
  (s) => s.id == 'jeden-den',
);
const zaber = (scena, id, dil) => {
  const s = structuredClone(FILM.sceny.find((x) => x.id == scena));
  s.zabery = s.zabery.slice(0, s.zabery.findIndex((z) => z.id == id) + 1);
  return {
    film: { ...FILM, sceny: [s] },
    cas: s.zabery.slice(0, -1).reduce((a, z) => a + z.sekund, 0) + s.zabery.at(-1).sekund * dil,
  };
};
const k = 'requestAnimationFrame(smycka)})</script>',
  html = stranka().replace(
    k,
    `{const _s=snimek;window.__sn=(v)=>{snimek=v?_s:()=>{}};window.__krokuj=(d)=>krok(d);window.__dbg=(c)=>eval(c);}` +
      k,
  ),
  srv = http.createServer((q, r) => {
    r.statusCode = /^\/(\?|$)/.test(q.url) ? 200 : 404;
    r.setHeader('content-type', 'text/html');
    r.end(r.statusCode == 200 ? html : '');
  });
await new Promise((r) => srv.listen(0, r));
let chyb = 0;
const over = (jm, ok, co) => {
  console.log(`${ok ? 'ok   ' : 'CHYBA'} ${jm}: ${co}`);
  if (!ok) chyb++;
};
const b = await chromium.launch({ args: PREP });
const W = 1120,
  H = 632;
// oba displeje jdou stejnými kroky, takže ryby stojí na stejném místě; obrázek se zmenší na 280 × 158 bodů
async function obraz(jadro, dpr, { film, cas }) {
  const p = await b.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: dpr });
  p.setDefaultTimeout(180000);
  p.on('pageerror', (e) => over('chyba na stránce', false, e.message));
  await p.addInitScript(ZAC);
  await p.goto(`http://localhost:${srv.address().port}/?uspora=0${jadro == 'webgl' ? '&webgl' : ''}#dni=60&mer=1`);
  await p.waitForFunction(() => window.__cekaj && __cekaj() && window.__stav, null, { polling: 100 });
  // bez WebGPU stránka tiše přejde na WebGL2 a test by zkoušel dvakrát totéž
  const kdo = await p.evaluate(() => __jadro);
  if ((kdo == 'WebGPU') != (jadro == 'webgpu')) throw Error(`chci ${jadro}, stránka kreslí přes ${kdo}`);
  const v = await p.evaluate(
    async ([film, cas]) => {
      REZISER.spust(film);
      __sn(false);
      for (let i = 0; i < 60 * 60 && REZISER.stav().celkemT < cas; i++) __krokuj(1 / 60);
      __sn(true);
      REZISER.pozastav();
      // kůže se pečou postupně, bez nich se ryba nekreslí
      for (let i = 0; i < 400 && !(__dbg('FILM_OBRAZ.strih()') && __dbg('RYBY.every((F) => F.d.kuze !== false)')); i++)
        await __krok(false);
      const fot = async () => {
        for (let i = 0; i < 4; i++) await __krok(false);
        const im = new Image();
        im.src = (await __krok(true))[0];
        await im.decode();
        const c = document.createElement('canvas');
        c.width = 280;
        c.height = 158;
        const x = c.getContext('2d');
        x.imageSmoothingQuality = 'high';
        x.drawImage(im, 0, 0, 280, 158);
        return [...x.getImageData(0, 0, 280, 158).data];
      };
      const s = await fot(),
        sirka = __dbg('cv.width');
      __dbg('JEZCI.forEach((j) => ((j.den0 = j.den), (j.den = 1e9)))');
      const bez = await fot();
      return { s, bez, sirka };
    },
    [film, cas],
  );
  await p.close();
  return v;
}
// kolik procent bodů se viditelně liší
const jine = (a, c) => {
  let n = 0;
  for (let i = 0; i < a.length; i += 4)
    if (Math.abs(a[i] - c[i]) + Math.abs(a[i + 1] - c[i + 1]) + Math.abs(a[i + 2] - c[i + 2]) > 110) n++;
  return (n / (a.length / 4)) * 100;
};
const ulohy = ['webgl', 'webgpu'].flatMap((j) => [
  ['kanic', j, zaber('cistici-stanice', 'z15', 0.8)],
  ['manta', j, zaber('navstevnik', 'z20', 0.4)],
]);
try {
  for (const [jm, j, z] of ulohy) {
    const [hruby, jemny] = await Promise.all([obraz(j, 1, z), obraz(j, 2, z)]);
    const r = jine(hruby.s, jemny.s);
    over(
      `${jm} (${j}) je na jemném displeji celý`,
      jemny.sirka > 1700 && r < 4,
      `plátno ${jemny.sirka}, liší se ${r.toFixed(2)} % bodů`,
    );
    if (jm == 'kanic') {
      const e = Math.max(jine(hruby.s, hruby.bez), jine(jemny.s, jemny.bez));
      over(`ježovka za kanicem (${j}) přes něj neprosvítá`, e < 0.15, `liší se ${e.toFixed(2)} % bodů`);
    }
  }
} finally {
  await b.close();
  srv.close();
}
process.exit(chyb ? 1 : 0);
