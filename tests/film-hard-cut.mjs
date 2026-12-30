// Ověří, že tvrdý střih ve filmu nikdy neukáže nedokreslený obraz: node tests/film-hard-cut.mjs [na-vysku|na-sirku] [--dil=1/4] [--jen=webgpu] [--vypis]
// Osm nezávislých případů: dvě okna × dva scénáře × dvě jádra; volby viz tests/pripady.mjs.
// Pustí pilot na obou jádrech (WebGL2 a WebGPU), u každého střihu vyfotí první snímek po něm,
// pak film zmrazí (čas stojí, kamera zůstane), nechá doběhnout vše, co se dokresluje, a vyfotí tutéž pózu znovu.
// První snímek se musí shodovat s ustáleným. Stojí na zmrazených hodinách jako compare-renderers.mjs.
// Potřebuje Playwright s Chromem a sestavený utes-web.html (npm run build). Výstup: tests/output/
import { chromium } from './browser-pool.mjs';
import http from 'http';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { PREP, REZIM, ZAC, stranka } from './compare-renderers.mjs';
import { spustPripady } from './pripady.mjs';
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
  // Poslední snímek předchozího záběru: každý snímek se zkopíruje do jednoho ze dvou pláten (to druhé drží ten před ním) a přečte se,
  // až když přijde střih. Kódovat kvůli tomu obrázek 60× za vteřinu stálo víc než samotné kreslení.
  const kopie = [0, 1].map(() => Object.assign(document.createElement('canvas'), { width: cv.width, height: cv.height }).getContext('2d'));
  let snimana = 0;
  const zkopiruj = () => {
    snimana ^= 1;
    const x = kopie[snimana];
    if (x.canvas.width != cv.width || x.canvas.height != cv.height) Object.assign(x.canvas, { width: cv.width, height: cv.height });
    x.globalCompositeOperation = 'copy';
    x.drawImage(cv, 0, 0);
  };
  window.__stav = () => ''; // stav života tu nikdo neporovnává, tak se neskládá
  let posledni = null,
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
      zkopiruj();
      return '';
    }
    const data = orig.apply(this, a);
    if (nove) zmena = { zaber: z, cas: stav().celkemT, clona, obraz: stav().obrazPripraven, data, predchozi: kopie[snimana] };
    if (!vynuti) zkopiruj();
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
    const c = info.predchozi.getImageData(0, 0, sirka, cv.height).data;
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

const prohlizec = () => (prohlizec.b ||= chromium.launch({ args: PREP })); // jeden na celý běh, každý případ má vlastní okno
async function beh(jadro, port, okno, scenar) {
  const p = await (await prohlizec()).newPage({ viewport: { width: okno[0], height: okno[1] }, deviceScaleFactor: 1 }),
    chyby = [];
  try {
    p.setDefaultTimeout(6e5);
    p.on('console', (m) => {
      const t = m.text();
      if (m.type() == 'error' && !/404/.test(t)) chyby.push(t.slice(0, 300));
    });
    // s chybou už případ projít nemůže, takže se na načtení stránky, která na ní zůstala stát, nečeká
    const spadla = new Promise((_, ne) => p.on('pageerror', (e) => (chyby.push(e.message), ne(e))));
    spadla.catch(() => {});
    await p.addInitScript(ZAC);
    await p.goto(`http://localhost:${port}/?${jadro == 'webgl' ? 'webgl&' : ''}${REZIM}#dni=60&mer=${process.env.LEHKE ? '.3' : '1'}`);
    await Promise.race([spadla, p.waitForFunction(() => window.__cekaj && __cekaj() && window.__stav, null, { polling: 100 })]);
    const v = await p.evaluate(BEH, { usazeni: USAZENI, scenar });
    return { ...v, chyby };
  } finally {
    await p.close();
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
// kolik vteřin případ asi trvá; za každým střihem se čeká na usazení, a kde jsou střihy všude, je to delší
const S = { pilot: 22, 'pilot-vsechny-strihy': 30 };
const vyber = process.argv.slice(2).filter((a) => !a.startsWith('--'));
const jmena = vyber.length ? vyber : Object.keys(OKNA);
if (jmena.some((j) => !OKNA[j])) {
  console.error('Použití: node tests/film-hard-cut.mjs [' + Object.keys(OKNA).join('|') + '] [--dil=1/4] [--jen=název] [--vypis]');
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
const over1 = async (jm, sj, jadro, over) => {
  const v = await beh(jadro, port, OKNA[jm], SCENARE[sj]);
  const tvrde = v.zaznamy.filter((z) => !(z.clona > 0.02)); // střih bez prolnutí: první snímek je vidět hned
  const kroje = tvrde.filter((z) => z.bloky >= MEZ.bloky);
  const nej = (k) => Math.max(0, ...tvrde.map((z) => z[k]));
  for (const z of v.zaznamy) {
    const zaklad = `${VEN}/film-strih-${jm}-${sj}-${jadro}-${String(Math.round(z.cas * 10)).padStart(4, '0')}`;
    if (kroje.includes(z)) {
      fs.writeFileSync(zaklad + '-prvni.png', Buffer.from(z.fotoPrvni.split(',')[1], 'base64'));
      fs.writeFileSync(zaklad + '-usazeny.png', Buffer.from(z.fotoUsazeny.split(',')[1], 'base64'));
      fs.writeFileSync(zaklad + '-rozdil.png', Buffer.from(z.fotoRozdil.split(',')[1], 'base64'));
      z.obrazky = `${path.relative(process.cwd(), zaklad)}-{prvni,usazeny,rozdil}.png`;
    }
    delete z.fotoPrvni;
    delete z.fotoUsazeny;
    delete z.fotoRozdil;
  }
  fs.writeFileSync(`${VEN}/film-strih-${jm}-${sj}-${jadro}.json`, JSON.stringify(v, null, 1));
  over('pilot doběhl', v.dokonceno, `${v.snimku} snímků`);
  over('stránka bez chyb', !v.chyby.length, v.chyby.slice(0, 3).join(' | '));
  over('kreslí správné jádro', v.jadro == (jadro == 'webgl' ? 'WebGL2' : 'WebGPU'), v.jadro);
  over(
    'první snímek po střihu je hotový',
    tvrde.length > 0 && !kroje.length,
    `střihů ${v.zaznamy.length} (bez prolnutí ${tvrde.length}), nejhorší bloky nad 8: ${(nej('bloky') * 100).toFixed(2)} % (pixely ${(nej('nad8') * 100).toFixed(2)} %)` +
      kroje
        .map((z) => `\n       střih v ${z.cas.toFixed(1)} s, záběr ${z.zaber}: bloky nad 8: ${(z.bloky * 100).toFixed(2)} %, pixely ${(z.nad8 * 100).toFixed(3)} %, max ${z.max}, ${z.obrazky}`)
        .join(''),
  );
  // bez téhle kontroly by test prošel i na prázdném obraze: předchozí záběr musí být od ustáleného znatelně jiný
  over('záběry se od sebe liší (citlivost)', nej('kontrola') > MEZ.kontrola, `${nej('kontrola').toFixed(1)}/255`);
};
const spatne = await spustPripady(
  jmena.flatMap((jm) =>
    Object.keys(SCENARE).flatMap((sj) =>
      ['webgl', 'webgpu'].map((jadro) => ({ jm: `${jm}/${sj}/${jadro}`, s: S[sj], beh: (over) => over1(jm, sj, jadro, over) })),
    ),
  ),
);
await (await prohlizec.b)?.close();
srv.close();
process.exit(spatne ? 1 : 0);
