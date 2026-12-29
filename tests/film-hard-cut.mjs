// Ověří, že tvrdý střih ve filmu nikdy neukáže nedokreslený obraz: node tests/film-hard-cut.mjs [na-vysku|na-sirku]
// Pustí pilot na obou jádrech (WebGL2 a WebGPU), u každého střihu vyfotí první snímek po něm,
// pak film zmrazí (čas stojí, kamera zůstane), nechá doběhnout vše, co se dokresluje, a vyfotí tutéž pózu znovu.
// První snímek se musí shodovat s ustáleným. Stojí na zmrazených hodinách jako compare-renderers.mjs.
// Potřebuje Playwright s Chromem a sestavený utes-web.html (npm run build). Výstup: tests/output/
import { createRequire } from 'module';
import { execSync } from 'child_process';
import http from 'http';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { PREP, REZIM, ZAC, stranka } from './compare-renderers.mjs';
const req = createRequire(import.meta.url);
let chromium;
try {
  ({ chromium } = req('playwright'));
} catch (e) {
  ({ chromium } = req(execSync('npm root -g').toString().trim() + '/playwright'));
}
const TADY = path.dirname(fileURLToPath(import.meta.url)),
  VEN = process.env.VEN || TADY + '/output';
fs.mkdirSync(VEN, { recursive: true });

// Okna: Duo na výšku (vnější displej) a na šířku. Rámování se liší, proto oba.
const OKNA = { 'na-vysku': [382, 580], 'na-sirku': [951, 537] };
// Mez: podíl bloků 16×16 px s rozdílem průměru nad 8/255. Živá zvířata (ostny ježovky v záběru p24) se po střihu ještě
// usazují a dělají kolem 1,7 %; chybějící obraz pozadí dělá desítky procent (zkouška: pripravObrazProZaber vypnutá dala 61 %).
const MEZ = { bloky: 0.025, kontrola: 3 }; // stejná mez jako při porovnání jader
const USAZENI = 45; // snímků, po které se zmrazený film nechá dokreslit

// V prohlížeči: pilot se pouští snímek po snímku, u každého střihu vznikne dvojice snímků.
const BEH = async ({ usazeni, scenar }) => {
  const stav = () => REZISER.stav();
  const orig = HTMLCanvasElement.prototype.toDataURL;
  const cv = document.getElementById('c');
  let posledni = null,
    predchozi = null,
    vynuti = false,
    zmena = null,
    clona = null;
  // __krok fotí vždy ihned po nakreslení snímku; skutečné foto se vrátí jen u prvního snímku nového záběru
  HTMLCanvasElement.prototype.toDataURL = function (...a) {
    if (this !== cv) return orig.apply(this, a);
    const z = stav().zaberId;
    const nove = posledni !== null && z !== null && z !== posledni;
    if (z !== null) posledni = z;
    if (!nove && !vynuti) {
      predchozi = orig.call(this, 'image/jpeg', 0.6);
      return '';
    }
    const data = orig.apply(this, a);
    if (nove) zmena = { zaber: z, cas: stav().celkemT, clona, obraz: stav().obrazPripraven, data, predchozi };
    if (!vynuti) predchozi = orig.call(this, 'image/jpeg', 0.6);
    return data;
  };
  const vyh = REZISER.kameraAdapter.vyhodnot;
  REZISER.kameraAdapter.vyhodnot = function (zaber, u, kontext) {
    const r = vyh.call(this, zaber, u, kontext);
    if (r) clona = r.clona;
    return r;
  };
  const N = async (s) => {
    const i = new Image();
    i.src = s;
    await i.decode();
    const c = document.createElement('canvas');
    c.width = i.width;
    c.height = i.height;
    const x = c.getContext('2d', { willReadFrequently: true });
    x.drawImage(i, 0, 0);
    return x.getImageData(0, 0, c.width, c.height).data;
  };
  REZISER.spust(scenar);
  await __krok(true);
  const zaznamy = [];
  let snimku = 0;
  while (stav().bezi && !stav().dokonceno && snimku < 60 * 90) {
    await __krok(true);
    snimku++;
    if (!zmena) continue;
    const info = zmena;
    zmena = null;
    // zmrazení: čas stojí, kamera i světlo zůstávají, dokreslují se jen dlaždice a textury
    REZISER.pozastav();
    for (let i = 0; i < usazeni; i++) await __krok(false);
    vynuti = true;
    const usazeny = (await __krok(true))[0];
    vynuti = false;
    REZISER.pokracuj();
    const [a, b] = [await N(info.data), await N(usazeny)];
    let soucet = 0,
      nad8 = 0,
      max = 0;
    const sirka = cv.width,
      rozdil = new ImageData(sirka, cv.height);
    for (let p = 0; p < a.length; p += 4) {
      const d = (Math.abs(a[p] - b[p]) + Math.abs(a[p + 1] - b[p + 1]) + Math.abs(a[p + 2] - b[p + 2])) / 3;
      soucet += d;
      if (d > 8) nad8++;
      if (d > max) max = d;
      rozdil.data[p] = rozdil.data[p + 1] = rozdil.data[p + 2] = Math.min(255, d * 4);
      rozdil.data[p + 3] = 255;
    }
    // bloky 16×16 px: chybějící dlaždice nebo stín změní průměr celého bloku, pohyb ostnů ježovky a ryb ne
    const BL = 16,
      bw = Math.ceil(sirka / BL),
      bh = Math.ceil(cv.height / BL);
    let bloku = 0,
      blokuNad8 = 0,
      blokSoucet = 0;
    for (let by = 0; by < bh; by++)
      for (let bx = 0; bx < bw; bx++) {
        let ra = 0,
          rb = 0,
          m = 0;
        for (let y = by * BL; y < Math.min(cv.height, by * BL + BL); y++)
          for (let x = bx * BL; x < Math.min(sirka, bx * BL + BL); x++) {
            const p = (y * sirka + x) * 4;
            ra += a[p] + a[p + 1] + a[p + 2];
            rb += b[p] + b[p + 1] + b[p + 2];
            m++;
          }
        const d = Math.abs(ra - rb) / (3 * m);
        bloku++;
        blokSoucet += d;
        if (d > 8) blokuNad8++;
      }
    const cd = document.createElement('canvas');
    cd.width = sirka;
    cd.height = cv.height;
    cd.getContext('2d').putImageData(rozdil, 0, 0);
    const n = a.length / 4;
    // kontrola citlivosti: poslední snímek předchozího záběru se od ustáleného nového musí zřetelně lišit
    const c = await N(info.predchozi);
    let kontrola = 0;
    for (let p = 0; p < c.length; p += 4)
      kontrola += (Math.abs(c[p] - b[p]) + Math.abs(c[p + 1] - b[p + 1]) + Math.abs(c[p + 2] - b[p + 2])) / 3;
    zaznamy.push({
      kontrola: kontrola / n,
      zaber: info.zaber,
      cas: info.cas,
      clona: info.clona,
      obraz: info.obraz,
      prumer: soucet / n,
      bloky: blokuNad8 / bloku,
      blokyPrumer: blokSoucet / bloku,
      nad8: nad8 / n,
      max: Math.round(max),
      fotoPrvni: info.data,
      fotoUsazeny: usazeny,
      fotoRozdil: cd.toDataURL('image/png'),
    });
  }
  return { zaznamy, snimku, dokonceno: stav().dokonceno, jadro: __jadro };
};

async function beh(jadro, port, okno, scenar) {
  const b = await chromium.launch({ args: PREP }),
    chyby = [];
  try {
    const p = await b.newPage({ viewport: { width: okno[0], height: okno[1] }, deviceScaleFactor: 1 });
    p.setDefaultTimeout(6e5);
    p.on('console', (m) => {
      const t = m.text();
      if (m.type() == 'error' && !/404/.test(t)) chyby.push(t.slice(0, 300));
    });
    p.on('pageerror', (e) => chyby.push(e.message));
    await p.addInitScript(ZAC);
    await p.goto(`http://localhost:${port}/?${jadro == 'webgl' ? 'webgl&' : ''}${REZIM}#dni=60&mer=1`);
    await p.waitForFunction(() => window.__cekaj && __cekaj() && window.__stav, null, { polling: 100 });
    const v = await p.evaluate(BEH, { usazeni: USAZENI, scenar });
    return { ...v, chyby };
  } finally {
    await b.close();
  }
}

// Dva scénáře: pilot tak, jak je, a pilot, kde je každý přechod tvrdý střih (i ty, které jsou ve filmu prolnutím).
// Druhý zkouší střihy do všech míst pilotu, i vzdálených, kam obraz útesu nemusí být dopředu hotový.
const pilot = JSON.parse(fs.readFileSync(TADY + '/../data/film-scripts.json', 'utf8')).scenare.find((s) => s.id == 'pilot');
const SCENARE = {
  pilot,
  'pilot-vsechny-strihy': {
    ...structuredClone(pilot),
    id: 'pilot-vsechny-strihy',
    sceny: structuredClone(pilot.sceny).map((sc) => ({
      ...sc,
      zabery: sc.zabery.map((z) => ({ ...z, kamera: { ...z.kamera, prechod: 'strih' } })),
    })),
  },
};
const vyber = process.argv[2];
const jmena = vyber ? [vyber] : Object.keys(OKNA);
if (jmena.some((j) => !OKNA[j])) {
  console.error('Použití: node tests/film-hard-cut.mjs [' + Object.keys(OKNA).join('|') + ']');
  process.exit(2);
}
const F = Buffer.from(stranka()),
  srv = http.createServer((q, r) => {
    if (/^\/(\?|$)/.test(q.url)) {
      r.setHeader('content-type', 'text/html');
      r.end(F);
    } else {
      r.statusCode = 404;
      r.end();
    }
  });
await new Promise((r) => srv.listen(0, r));
const port = srv.address().port;
let spatne = 0;
for (const jm of jmena) {
  for (const [sj, scenar] of Object.entries(SCENARE)) for (const jadro of ['webgl', 'webgpu']) {
    const stitek = `${jm} ${sj} ${jadro}`;
    try {
      const v = await beh(jadro, port, OKNA[jm], scenar);
      const tvrde = v.zaznamy.filter((z) => !(z.clona > 0.02)); // střih bez prolnutí: první snímek je vidět hned
      const kroje = tvrde.filter((z) => z.bloky >= MEZ.bloky);
      // bez téhle kontroly by test prošel i na prázdném obraze: předchozí záběr musí být od ustáleného znatelně jiný
      const citlivy = Math.max(0, ...tvrde.map((z) => z.kontrola)) > MEZ.kontrola;
      const ok =
        v.dokonceno &&
        !v.chyby.length &&
        v.jadro == (jadro == 'webgl' ? 'WebGL2' : 'WebGPU') &&
        tvrde.length > 0 &&
        kroje.length == 0 &&
        citlivy;
      if (!ok) spatne++;
      for (const z of v.zaznamy) {
        const zaklad = `${VEN}/film-strih-${jm}-${sj}-${jadro}-${String(Math.round(z.cas * 10)).padStart(4, '0')}`;
        if (kroje.includes(z)) {
          fs.writeFileSync(zaklad + '-prvni.png', Buffer.from(z.fotoPrvni.split(',')[1], 'base64'));
          fs.writeFileSync(zaklad + '-usazeny.png', Buffer.from(z.fotoUsazeny.split(',')[1], 'base64'));
          fs.writeFileSync(zaklad + '-rozdil.png', Buffer.from(z.fotoRozdil.split(',')[1], 'base64'));
        }
        delete z.fotoPrvni;
        delete z.fotoUsazeny;
        delete z.fotoRozdil;
      }
      fs.writeFileSync(`${VEN}/film-strih-${jm}-${sj}-${jadro}.json`, JSON.stringify(v, null, 1));
      console.log(
        ok ? 'OK   ' : 'CHYBA',
        stitek.padEnd(34),
        `střihů ${v.zaznamy.length} (bez prolnutí ${tvrde.length}), nejhorší bloky nad 8: ${(Math.max(0, ...tvrde.map((z) => z.bloky)) * 100).toFixed(2)} % (pixely ${(Math.max(0, ...tvrde.map((z) => z.nad8)) * 100).toFixed(2)} %)`,
        `citlivost ${Math.max(0, ...tvrde.map((z) => z.kontrola)).toFixed(1)}/255`,
        v.dokonceno ? '' : 'pilot nedoběhl',
        v.chyby.slice(0, 3).join(' | '),
      );
      for (const z of kroje)
        console.log(`       střih v ${z.cas.toFixed(1)} s, záběr ${z.zaber}: bloky nad 8: ${(z.bloky * 100).toFixed(2)} %, pixely ${(z.nad8 * 100).toFixed(3)} %, max ${z.max}`);
    } catch (e) {
      spatne++;
      console.log('CHYBA', stitek, e.message.slice(0, 400));
    }
  }
}
srv.close();
process.exit(spatne ? 1 : 0);
