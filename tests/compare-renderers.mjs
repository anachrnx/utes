// Porovná obě jádra (WebGL2 a WebGPU) na stejných scénách: node tests/compare-renderers.mjs [--smoke | --full | scéna ...] [--dil=2/6] [--jen=kamera] [--vypis]
// --smoke projde jen osm scén, které pokryjí hlavní cesty kreslení (na PR); --full a běh bez voleb všechny. --dil a --jen viz tests/pripady.mjs.
// Stojí na zmrazeném čase (#t=…) a na falešných hodinách, takže obě strany dostanou tytéž snímky a rozdíl je jen v jádru.
// Kontroluje se obraz po pixelech a po každém snímku i přesný stav života (polohy a natočení ryb, kamera, čas).
// Obě jádra hrají scénu souběžně a snímky běží přímo ve stránce, ven jdou stavy po každém z nich najednou. Když se rozejdou, vypíše se
// první jiný snímek a hodnota, která se liší.
// LEHKE=1 zmenší textury i obraz. Je to na počítač bez grafiky, kde plná scéna trvá minuty: stav a hrubé chyby se poznají, do vydání platí jen plný běh.
// Potřebuje Playwright s Chromem a sestavený utes-web.html (npm run build). Výstup: tests/output/
import { chromium, PREP, PREP_SW } from './browser-pool.mjs';
import { spustPripady } from './pripady.mjs';
import http from 'http';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
const TADY = path.dirname(fileURLToPath(import.meta.url)),
  VEN = process.env.VEN || TADY + '/output',
  LEHKE = !!process.env.LEHKE,
  PEC = process.env.PEC || (LEHKE ? '128' : '2048'); // pečení textury korálu je na procesoru pomalé; PEC = 4096 je plná kvalita
fs.mkdirSync(VEN, { recursive: true });
const D = 'stav=0&dni=60',
  kolo = (n) => ({ kolo: n }),
  tuk = (x, y) => ({ tuk: [x, y] });
// h: adresa za #, n: kolik snímků, co: co se kdy stane (kolečko, klepnutí, velikost okna, manta posunutá do záběru), foto: po kolikátém snímku se fotí
export const SCENY = {
  den: { jm: 'Poledne', h: 't=20&' + D },
  cely: { jm: 'Celý útes, široký displej (#cely)', h: 't=20&' + D + '&oddal=1', okno: [960, 600] },
  celyVysoky: { jm: 'Celý útes, vysoký displej (#cely)', h: 't=20&' + D + '&oddal=1', okno: [430, 620] },
  kameraVlevo: { jm: 'Volná kamera, −45°', h: 't=20&' + D, n: 90, co: { 2: { klavesa: ['ArrowLeft', 23] } } },
  kameraVpravo: { jm: 'Volná kamera, +45°', h: 't=20&' + D, n: 90, co: { 2: { klavesa: ['ArrowRight', 23] } } },
  kameraBlizko: { jm: 'Volná kamera, detail', h: 't=20&' + D, n: 90, co: { 2: { kolecko: -70, ctrl: true } } },
  zatazeno: { jm: 'Zataženo', h: 't=20&stav=1&dni=60' },
  zapad: { jm: 'Západ slunce', h: 't=20&stav=2&dni=60' },
  mesic: { jm: 'Úplněk, vysunuté polypy', h: 't=20&stav=3&dni=60&kam=0,-30' },
  hloubka: { jm: 'Hloubka za novu, svítící ryby', h: 't=20&stav=4&dni=60&kam=0,-108' },
  hladina: { jm: 'Pohled k hladině', h: 't=20&' + D + '&kam=0,36' },
  boure: {
    jm: 'Bouřka, déšť na hladině',
    h: 'cas=2026-06-20T14:00:00&mraky=1&dest=5&vitr=55&dni=60&kam=0,30&mer=1',
    n: 20,
  },
  zpustly: { jm: 'Zpustlý útes, vybělené korály a řasy', h: 'cas=2026-12-26T11:30:00&mraky=0&dni=60&pust=60' },
  stary: { jm: 'Starý útes, 190 dní', h: 't=20&stav=0&dni=190&kam=0,-20' },
  prvni: { jm: 'První den, nový útes', h: 't=20&stav=0&dni=0&uvod=1' },
  zelva: { jm: 'Kareta', h: 'stav=0&dni=190&zelva=.01&host=16.5', n: 40 },
  manta: { jm: 'Manta', h: 'cas=2026-12-26T11:30:00&mraky=0&dni=60&manta=.01', n: 40, co: { 10: { manta: 0.55 } } },
  beleni: {
    jm: 'Devátý den silného oteplení, vybělené korály',
    h: 'cas=2026-12-26T11:30:00&mraky=0&dni=60&zasah=otepleni&sila=1&zasdny=9',
    n: 60, // zásah se spustí až po načtení a obraz i světlo se půl vteřiny prolínají
  },
  hvezda: { jm: 'Trnová koruna', h: 'cas=2026-12-26T11:30:00&mraky=0&dni=60&nep=hvezda&kam=0,-30', n: 20 },
  sit: { jm: 'Rybářská síť', h: 'cas=2026-12-26T11:30:00&mraky=0&dni=60&nep=sit', n: 20 },
  lahev: { jm: 'Lahev', h: 'cas=2026-12-26T11:30:00&mraky=0&dni=60&nep=lahev', n: 20 },
  treni: { jm: 'Tření korálů', h: 'stav=3&dni=60&treni=1', n: 60 },
  posun: {
    jm: 'Uprostřed posouvání stěny',
    h: D,
    n: 40,
    co: { 8: kolo(300), 14: kolo(300), 22: kolo(300), 28: kolo(300) },
  },
  krmeni: { jm: 'Krmení ryb klepnutím', h: D, n: 90, co: { 4: tuk(0.45, 0.5), 30: tuk(0.4, 0.45) } },
  pohyb: { jm: 'Dvě vteřiny plavání', h: D, n: 120 },
  meduzy: { jm: 'Medúzy ve dne', h: D + '&kam=0,-20', n: 20, okno: [480, 300] },
  meduzynoc: {
    jm: 'Svítící medúzy v noci',
    h: 'cas=2027-01-07T23:30:00&mraky=0&dni=60&kam=0,-60',
    n: 20,
    okno: [480, 300],
  },
  kryt: { jm: 'Úkryt hejna', h: D + '&uskaly=kryt', n: 150, okno: [480, 300] },
  murena: { jm: 'Muréna v díře a při lovu', h: D + '&lov=murena', n: 30, okno: [480, 300] },
  dravci: { jm: 'Dravci a hejno anthias', h: D + '&prehlidka=kanic,perutyn,kranas,anthiasM', n: 12 },
  lov: { jm: 'Lov kanice', h: D + '&lov=kanic&kam=0,-20', n: 110, okno: [480, 300] },
  naraz: { jm: 'Náraz do korálu', h: D + '&uskaly=naraz', n: 700, okno: [480, 300] },
  okno: { jm: 'Po změně velikosti okna', h: 't=20&' + D, n: 4, co: { 2: { okno: [700, 520] } } },
  navsteva: { jm: 'Ryby na přivolání', h: 't=20&' + D + '&prehlidka=pomec,beloprsy,ploskozubec' },
  retina: { jm: 'Retina displej (2×)', h: 't=20&' + D, okno: [480, 300], dpr: 2 },
  cockaZdravi: { jm: 'Čočka zdraví korálů', h: 't=20&' + D + '&zdravi=1' },
  cockaRasy: { jm: 'Čočka řas', h: 't=20&' + D + '&rasy=1' },
  nad: { jm: 'Nad hladinou v poledne', h: 't=20&' + D + '&nad=6' },
  nadryba: { jm: 'Nad hladinou, ryba ve skoku a ptáci', h: 't=12.6&' + D + '&nad=6' },
  nadzapad: { jm: 'Nad hladinou při západu', h: 't=48.95&stav=2&dni=60&nad=6' },
  rez: { jm: 'Kamera přesně na hladině', h: 't=20&' + D + '&nad=0' },
  podhladinou: { jm: 'Těsně pod hladinou', h: 't=20&' + D + '&nad=-1.8' },
};
export const SMOKE = ['den', 'mesic', 'boure', 'cely', 'kameraBlizko', 'manta', 'kryt', 'nad'];
// volná kamera na ±45° v jiných hloubkách a vzdálenostech (#52); že v obraze není díra, hlídá tests/camera-angles.mjs
Object.assign(SCENY, {
  kameraVlevoDole: {
    jm: 'Volná kamera, −45° u dna',
    h: 't=20&' + D + '&kam=0,-108',
    n: 90,
    co: { 2: { klavesa: ['ArrowLeft', 23] } },
  },
  kameraVlevoCely: {
    jm: 'Volná kamera, −45°, celý útes',
    h: 't=20&' + D,
    n: 240,
    co: { 2: { klavesa: ['ArrowLeft', 23] }, 4: { kolecko: 300, ctrl: true } },
  },
  kameraVpravoCely: {
    jm: 'Volná kamera, +45°, celý útes',
    h: 't=20&' + D,
    n: 240,
    co: { 2: { klavesa: ['ArrowRight', 23] }, 4: { kolecko: 300, ctrl: true } },
  },
});
// USPORA=1 (0, auto) před příkazem pustí zkoušku v daném režimu; jinak platí režim podle zařízení, na počítači plná kvalita
export const REZIM = process.env.USPORA ? 'uspora=' + process.env.USPORA : '';
export const ZAC = () => {
  // falešné hodiny a ruční snímky
  const D0 = 1798000000000;
  let t = 1000;
  Date.now = () => D0 + Math.round(t);
  const D1 = Date;
  window.Date = class extends D1 {
    constructor(...a) {
      a.length ? super(...a) : super(D0 + Math.round(t));
    }
    static now() {
      return D0 + Math.round(t);
    }
  };
  performance.now = () => t;
  let s = 7;
  Math.random = () => (s = (s * 16807) % 2147483647) / 2147483647;
  let q = [];
  window.requestAnimationFrame = (f) => {
    q.push(f);
    return 1;
  };
  window.__cekaj = () => q.length;
  window.__casy = [];
  const pravy = Performance.prototype.now;
  window.__krok = async (foto) => {
    t += 1000 / 60;
    const l = q;
    q = [];
    const a = pravy.call(performance);
    for (const f of l) f(t);
    await null;
    await null;
    __casy.push(pravy.call(performance) - a);
    const o = foto ? document.getElementById('c').toDataURL('image/png') : null;
    if (window.__zar) await __zar.queue.onSubmittedWorkDone();
    return [o, __stav()];
  };
  if (window.GPUAdapter) {
    const o = GPUAdapter.prototype.requestDevice;
    GPUAdapter.prototype.requestDevice = async function (x) {
      return (window.__zar = await o.call(this, x));
    };
  }
};
export { PREP };
export const stranka = () => {
  let s = fs.readFileSync(TADY + '/../utes-web.html', 'utf8');
  const k = 'requestAnimationFrame(smycka)})</script>';
  if (!s.includes(k) || !s.includes('PEC = 4096') || !s.includes('(D.kuze || 1536)')) throw Error('sestavení se změnilo');
  return s
    .replace('PEC = 4096', 'PEC = ' + PEC)
    .replace(/SB = 1536,\s*SBH = 3584/, (x) => (LEHKE ? 'SB=192,SBH=448' : x))
    .replace('(D.kuze || 1536)', LEHKE ? '48' : '(D.kuze || 1536)')
    .replace(
      k,
      `window.__jadro=gl.jadro||'WebGL2';window.__manta=u=>{HOST.u=u};window.__stav=()=>JSON.stringify([T,TK,kam.x,kam.y,[...VP],RYBY.map(F=>[F.p,F.f,F.PLV,F.OH,F.fl]),HEJNA.map(h=>h.F.map(F=>[F.p,F.f,F.PLV])),ZRNA.map(z=>z.p),HOST&&[HOST.p,HOST.t],NEPO&&[NEPO.typ,NEPO.p],MERIT,OBRAZY.map(m=>[m.klic,m.vyd,m.hot])]);` +
        k,
    );
};
// kolik vteřin asi scéna trvá, podle toho se vyváží díly (--dil): hlavně načtení, pak snímky a velikost obrazu
const vteriny = ({ n = 3, okno = [960, 600], dpr = 1 }) => 4 + (n * (0.6 + (okno[0] * okno[1]) / 576000)) / 60 + (dpr > 1 ? 10 : 0);
// co je co v poli, které vrací __stav
const STAV = ['T', 'TK', 'kam.x', 'kam.y', 'VP', 'RYBY', 'HEJNA', 'ZRNA', 'HOST', 'NEPO', 'MERIT', 'OBRAZY'];
// jeden prohlížeč na celý běh, scéna má vlastní okno
const BEZI = new Map(),
  prohlizec = (args) => {
    const k = args.join();
    if (!BEZI.has(k)) BEZI.set(k, chromium.launch({ args }));
    return BEZI.get(k);
  };
// Ve stránce: odehraje snímky od až po a vrátí stav po každém z nich.
const HRAJ = async ({ od, po, n, co }) => {
  const stavy = [],
    kanal = new MessageChannel();
  let foto = null;
  for (let i = od; i <= po; i++) {
    const c = co[i];
    if (c?.manta) __manta(c.manta);
    if (c?.kolo) dispatchEvent(new WheelEvent('wheel', { deltaY: c.kolo }));
    if (c?.kolecko)
      dispatchEvent(new WheelEvent('wheel', { deltaY: c.kolecko, ctrlKey: !!c.ctrl, cancelable: true }));
    // jeden tah prstem patří původní kameře a otočí ji jen o pár stupňů, na ±45° vedou šipky
    for (let i = 0; i < (c?.klavesa?.[1] || 0); i++)
      dispatchEvent(new KeyboardEvent('keydown', { key: c.klavesa[0], cancelable: true }));
    if (c?.tuk) {
      const o = {
        clientX: c.tuk[0] * innerWidth,
        clientY: c.tuk[1] * innerHeight,
        isPrimary: true,
        bubbles: true,
      };
      dispatchEvent(new PointerEvent('pointerdown', o));
      dispatchEvent(new PointerEvent('pointerup', o));
    }
    const [f, stav] = await __krok(i == n);
    if (f) foto = f;
    stavy.push(stav);
    // mezi snímky se jako ve skutečnosti dostane na řadu i všechno ostatní: časovače, zprávy, dokončené překlady
    await new Promise((r) => ((kanal.port1.onmessage = r), kanal.port2.postMessage(0)));
  }
  kanal.port1.close();
  return { foto, stavy };
};
// stránka zůstane otevřená, zavírá ji ten, kdo si o ni řekl
async function jedno(jmeno, jadro, port, stranky) {
  const S = SCENY[jmeno],
    // Při dvojnásobném rozlišení se jádra na Metalu liší víc, než mez dovoluje: zatím procesorem.
    b = await prohlizec(S.dpr ? PREP_SW : PREP),
    ch = [],
    okno = S.okno || [960, 600],
    p = await b.newPage({ viewport: { width: okno[0], height: okno[1] }, deviceScaleFactor: S.dpr || 1 });
  stranky.push(p);
  p.setDefaultTimeout(6e5);
  p.on('console', (m) => {
    const t = m.text();
    if (m.type() == 'error' && !/404/.test(t)) ch.push(t.slice(0, 300));
  });
  // s chybou už scéna projít nemůže, takže se na načtení stránky, která na ní zůstala stát, nečeká
  const spadla = new Promise((_, ne) => p.on('pageerror', (e) => (ch.push(e.message), ne(Error(`${jadro}: ${e.message}`)))));
  spadla.catch(() => {});
  await p.addInitScript(ZAC);
  const h = LEHKE ? S.h.replace(/&?mer=[\d.]+/, '') + '&mer=.15' : S.h + (/mer=/.test(S.h) ? '' : '&mer=1');
  await p.goto(`http://localhost:${port}/?${jadro == 'webgl' ? 'webgl&' : ''}${REZIM}#${h}`);
  await Promise.race([spadla, p.waitForFunction(() => window.__cekaj && __cekaj() && window.__stav, null, { polling: 100 })]);
  const kdo = await p.evaluate(() => __jadro),
    n = S.n || 3,
    co = S.co || {},
    // velikost okna umí změnit jen Playwright, takže se před takovým snímkem běh ve stránce přeruší
    zlomy = Object.keys(co).map(Number).filter((i) => co[i].okno),
    st = [];
  let foto;
  for (let od = 1; od <= n; ) {
    if (co[od]?.okno) await p.setViewportSize({ width: co[od].okno[0], height: co[od].okno[1] });
    const po = Math.min(n, ...zlomy.filter((i) => i > od).map((i) => i - 1)),
      r = await p.evaluate(HRAJ, { od, po, n, co });
    st.push(...r.stavy);
    if (r.foto) foto = Buffer.from(r.foto.split(',')[1], 'base64');
    od = po + 1;
  }
  const cas = await p.evaluate(
    () => __casy.slice(-10).sort((a, b) => a - b)[Math.floor(Math.min(10, __casy.length) / 2)],
  );
  fs.writeFileSync(`${VEN}/${jmeno}-${jadro}.png`, foto);
  return { kdo, st, ch, cas };
}
// první hodnota, ve které se dva stavy liší: „RYBY[3][0][1]: -4.21 / -4.2“
function coSeLisi(a, b, kde = '') {
  if (a && b && typeof a == 'object' && typeof b == 'object') {
    for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) {
      const r = coSeLisi(a[k], b[k], kde ? `${kde}[${k}]` : STAV[k]);
      if (r) return r;
    }
    return '';
  }
  return Object.is(a, b) ? '' : `${kde}: ${JSON.stringify(a)} / ${JSON.stringify(b)}`;
}
// rozdíl dvou PNG počítá prohlížeč, aby nebyla potřeba žádná knihovna
async function rozdil(jmeno) {
  const p = await (await prohlizec(PREP)).newPage();
  try {
    const U = (j) => 'data:image/png;base64,' + fs.readFileSync(`${VEN}/${jmeno}-${j}.png`).toString('base64');
    const r = await p.evaluate(
      async (u) => {
        const N = async (s) => {
            const i = new Image();
            i.src = s;
            await i.decode();
            const c = document.createElement('canvas');
            c.width = i.width;
            c.height = i.height;
            const x = c.getContext('2d', { willReadFrequently: true });
            x.drawImage(i, 0, 0);
            return x.getImageData(0, 0, c.width, c.height);
          },
          [a, b] = [await N(u[0]), await N(u[1])];
        if (a.width != b.width || a.height != b.height) return { chyba: 'jiná velikost' };
        let s = 0,
          mx = 0,
          n2 = 0,
          n8 = 0,
          cl = 0;
        const n = a.width * a.height,
          B = 16,
          bw = Math.ceil(a.width / B),
          bl = new Float64Array(bw * Math.ceil(a.height / B)),
          c = document.createElement('canvas');
        c.width = a.width;
        c.height = a.height;
        const x = c.getContext('2d'),
          o = x.createImageData(a.width, a.height);
        for (let i = 0; i < n; i++) {
          let m = 0;
          for (let k = 0; k < 3; k++) {
            const d = Math.abs(a.data[i * 4 + k] - b.data[i * 4 + k]);
            s += d;
            if (d > m) m = d;
          }
          if (m > mx) mx = m;
          if (m > 2) n2++;
          if (m > 8) n8++;
          bl[((i / a.width / B) | 0) * bw + (((i % a.width) / B) | 0)] += m / B / B;
          o.data[i * 4] = o.data[i * 4 + 1] = o.data[i * 4 + 2] = Math.min(255, m * 10);
          o.data[i * 4 + 3] = 255;
        }
        x.putImageData(o, 0, 0);
        const pr = s / n / 3,
          mse = (() => {
            let q = 0;
            for (let i = 0; i < n * 4; i++) if (i % 4 < 3) q += (a.data[i] - b.data[i]) ** 2;
            return q / n / 3;
          })();
        const top = [...bl.keys()]
          .sort((p, q) => bl[q] - bl[p])
          .slice(0, 4)
          .map((i) => ({ x: (i % bw) * B + B / 2, y: ((i / bw) | 0) * B + B / 2, v: +bl[i].toFixed(1) }));
        return {
          prumer: pr,
          psnr: mse ? 10 * Math.log10(65025 / mse) : 99,
          max: mx,
          nad2: n2 / n,
          nad8: n8 / n,
          mista: top,
          w: a.width,
          h: a.height,
          obr: c.toDataURL('image/png'),
        };
      },
      [U('webgl'), U('webgpu')],
    );
    if (r.obr) {
      fs.writeFileSync(`${VEN}/${jmeno}-rozdil.png`, Buffer.from(r.obr.split(',')[1], 'base64'));
      delete r.obr;
    }
    return r;
  } finally {
    await p.close();
  }
}

if (process.argv[1] && fs.realpathSync(process.argv[1]) == fileURLToPath(import.meta.url)) {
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
  const A = process.argv.slice(2),
    jmena = A.filter((a) => !a.startsWith('--')),
    J = jmena.length ? jmena : A.includes('--smoke') ? SMOKE : Object.keys(SCENY),
    neznam = J.filter((j) => !SCENY[j]);
  if (neznam.length) {
    console.error(`neznámá scéna ${neznam.join(', ')}, jsou: ${Object.keys(SCENY).join(' ')}`);
    process.exit(2);
  }
  const porovnej = async (j, over) => {
    const stranky = [];
    try {
      // když jedno jádro spadne, na druhé se počká, ať po sobě nenechá otevřenou stránku
      const v = await Promise.allSettled([jedno(j, 'webgl', port, stranky), jedno(j, 'webgpu', port, stranky)]),
        pad = v.find((x) => x.status == 'rejected');
      if (pad) throw pad.reason;
      const [a, b] = v.map((x) => x.value),
        // stránky zůstávají během porovnání obrazů otevřené, aby stihly ohlásit i opožděné chyby
        [r] = await Promise.all([rozdil(j), new Promise((r) => setTimeout(r, 300))]),
        n = SCENY[j].n || 3,
        k = a.st.findIndex((x, i) => x !== b.st[i]);
      Object.assign(r, {
        jmeno: j,
        popis: SCENY[j].jm,
        adresa: SCENY[j].h,
        snimku: a.st.length,
        stavStejny: k < 0 && a.st.length == n && b.st.length == n,
        chyby: [...a.ch, ...b.ch],
        jadra: [a.kdo, b.kdo],
        js: [a.cas, b.cas],
        pec: +PEC,
      });
      if (k >= 0) r.lisiSe = coSeLisi(...[a, b].map((x) => JSON.parse(x.st[k] ?? 'null')));
      r.ok =
        !r.chyba &&
        r.stavStejny &&
        !r.chyby.length &&
        a.kdo == 'WebGL2' &&
        b.kdo == 'WebGPU' &&
        r.prumer < 1 &&
        r.nad8 < 0.005;
      fs.writeFileSync(`${VEN}/${j}.json`, JSON.stringify(r, null, 1));
      over(
        j,
        r.ok,
        (r.chyba ||
          `průměr ${r.prumer.toFixed(3)}/255  PSNR ${r.psnr.toFixed(1)} dB  >8: ${(r.nad8 * 100).toFixed(3)} %  max ${r.max}  stav ${r.stavStejny ? 'shodný' : 'JINÝ od snímku ' + (k + 1)}  snímků ${r.snimku}  JS ${a.cas.toFixed(1)}/${b.cas.toFixed(1)} ms`) +
          (r.lisiSe ? `\n       WebGL2 / WebGPU, první rozdíl ${r.lisiSe}` : '') +
          (r.ok ? '' : `\n       obrázky: ${path.relative(process.cwd(), VEN)}/${j}-{webgl,webgpu,rozdil}.png`) +
          r.chyby.slice(0, 3).map((c) => '\n       ' + c).join(''),
      );
    } finally {
      await Promise.all(stranky.map((p) => p.close().catch(() => {})));
    }
  };
  const spatne = await spustPripady(J.map((j) => ({ jm: j, s: vteriny(SCENY[j]), beh: (over) => porovnej(j, over) })));
  for (const b of BEZI.values()) await (await b).close();
  srv.close();
  process.exit(spatne ? 1 : 0);
}
