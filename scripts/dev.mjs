// Vývojový server bez sestavování: npm run dev [-- --port=3000]
// Stránka se při každém načtení složí rovnou ze src/ a sítě se posílají tak, jak leží v data/, takže změna je vidět hned po uložení
// (stránka se sama načte znovu). Za # jdou psát volby přímo, třeba http://localhost:3000/#lab=ryba:kanic&stav=lov.
// Poslouchá jen na tomhle počítači.
import fs from 'fs';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import { page, sit } from './build.mjs';
import { MESHES, IMAGES } from './assets.mjs';
import { overScenare } from './validate-script.mjs';
import { SLOZKA_NARACE, JAZYKY, ID_NA_SOUBOR } from './validate-narace.mjs';

const KORE = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const site = new Map(), // zaokrouhlené sítě, spočítají se jednou
  data = (n) => site.get(n) || site.set(n, sit(n)).get(n);
const OBNOVA = `<script>new EventSource('/zmeny').onmessage=()=>location.reload()</script>`;
// nahrávky vypravěče rovnou z data/narace/, seznam ve stejném tvaru jako po sestavení
const nahravka = (j, id) => path.join(SLOZKA_NARACE, ID_NA_SOUBOR(j, id));
const seznamNarace = () => ({
  radky: JSON.parse(fs.readFileSync(path.join(SLOZKA_NARACE, 'narace.json'), 'utf8')).radky.map(({ id, cs, en }) => ({
    id,
    cs,
    en,
    soubor: Object.fromEntries(JAZYKY.map((j) => [j, [`narace/${j}/${id}`, fs.statSync(nahravka(j, id)).size]])),
  })),
});
const stranka = () => {
  const scenare = JSON.parse(fs.readFileSync('data/film-scripts.json', 'utf8')); // build.mjs ho čte jen jednou při spuštění
  overScenare(scenare);
  const files = Object.fromEntries([
    ...Object.keys(MESHES).map((n) => [n, [`data/${n}.bin`, data(n).length]]),
    ...Object.entries(IMAGES).map(([id, f]) => [id, [`data/${f}`, fs.statSync('data/' + f).size]]),
  ]);
  // sklad prohlížeče by držel stará data pod stejnou adresou
  return page({ files, web: null, narace: 'narace.json', layouts: {}, surova: true, scenare }).replace("const SKLAD = 'utes-data',", "const caches = null, SKLAD = 'utes-data',") + OBNOVA;
};

export function spustDev(port = 3000) {
  process.chdir(KORE);
  const klienti = new Set();
  let cekani = null;
  const hlidky = ['src', 'data', 'scripts'].map((d) =>
    fs.watch(d, { recursive: true }, () => {
      clearTimeout(cekani);
      cekani = setTimeout(() => {
        site.clear();
        for (const r of klienti) r.write('data: 1\n\n');
      }, 80);
    }),
  );
  const s = http.createServer((q, r) => {
    const posli = (typ, obsah) => r.writeHead(200, { 'content-type': typ, 'cache-control': 'no-store' }).end(obsah);
    let cesta;
    try {
      cesta = decodeURIComponent(q.url.split(/[?#]/)[0]);
    } catch (e) {
      return r.writeHead(400).end();
    }
    try {
      if (cesta == '/' || cesta == '/index.html') return posli('text/html; charset=utf-8', stranka());
      if (cesta == '/zmeny') {
        r.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-store' }).write(':\n\n');
        klienti.add(r);
        return q.on('close', () => klienti.delete(r));
      }
      const [, n] = cesta.match(/^\/data\/(\w+)\.bin$/) || [];
      if (MESHES[n]) return posli('application/octet-stream', data(n));
      if (cesta == '/narace.json') return posli('application/json', JSON.stringify(seznamNarace()));
      const [, j, id] = cesta.match(/^\/narace\/(\w+)\/(\d+)$/) || [];
      if (JAZYKY.includes(j) && fs.existsSync(nahravka(j, id))) return posli('audio/mp4', fs.readFileSync(nahravka(j, id)));
      const obr = Object.values(IMAGES).find((f) => cesta == '/data/' + f);
      if (obr) return posli('image/jpeg', fs.readFileSync('data/' + obr));
      r.writeHead(404).end();
    } catch (e) {
      // chyba ve zdrojích (třeba chybějící překlad) se ukáže ve stránce a po opravě se sama načte znovu
      console.error(e.message);
      if (!r.headersSent) r.writeHead(500, { 'content-type': 'text/html; charset=utf-8' }).end('<pre>' + e.message.replace(/</g, '&lt;') + '</pre>' + OBNOVA);
    }
  });
  return new Promise((ok, ne) => {
    s.once('error', (e) => {
      hlidky.forEach((h) => h.close()); // jinak by proces kvůli hlídání souborů neskončil
      ne(e);
    });
    s.listen(port, '127.0.0.1', () =>
      ok({
        url: `http://localhost:${s.address().port}`,
        zavri: () => {
          hlidky.forEach((h) => h.close());
          s.closeAllConnections();
          s.close();
        },
      }),
    );
  });
}
if (import.meta.main) {
  const port = +(process.argv.find((a) => a.startsWith('--port=')) || '=3000').split('=')[1];
  spustDev(port).then(
    ({ url }) => console.log(`${url}\n${url}/#lab=ryba:kanic&koral=vetev@0,0,0+vetev@1.4,0,0&stav=lov&start=-3,0,0&cil=3,0,0&debug=vektory,stopa,hitbox\n${url}/#lab=reziser`),
    (e) => {
      console.error(e.code == 'EADDRINUSE' ? `port ${port} je obsazený, zkus --port=3001` : e.message);
      process.exitCode = 1;
    },
  );
}
