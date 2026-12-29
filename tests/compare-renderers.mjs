// Porovná obě jádra (WebGL2 a WebGPU) na stejných scénách: node tests/compare-renderers.mjs [scéna ...]
// Stojí na zmrazeném čase (#t=…) a na falešných hodinách, takže obě strany dostanou tytéž snímky a rozdíl je jen v jádru.
// Kontroluje se obraz po pixelech a po každém snímku i přesný stav života (polohy a natočení ryb, kamera, čas).
// Potřebuje Playwright s Chromem a sestavený utes-web.html (npm run build). Výstup: tests/output/
import { createRequire } from 'module';
import { execSync } from 'child_process';
import http from 'http';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
const req = createRequire(import.meta.url);
let chromium;
try {
  ({ chromium } = req('playwright'));
} catch (e) {
  ({ chromium } = req(execSync('npm root -g').toString().trim() + '/playwright'));
}
const TADY = path.dirname(fileURLToPath(import.meta.url)),
  VEN = process.env.VEN || TADY + '/output',
  PEC = process.env.PEC || '2048'; // pečení textury korálu je na procesoru pomalé; PEC = 4096 je plná kvalita
fs.mkdirSync(VEN, { recursive: true });
const D = 'stav=0&dni=60',
  kolo = (n) => ({ kolo: n }),
  tuk = (x, y) => ({ tuk: [x, y] });
// h: adresa za #, n: kolik snímků, co: co se kdy stane (kolečko, klepnutí, velikost okna, manta posunutá do záběru), foto: po kolikátém snímku se fotí
export const SCENY = {
  den: { jm: 'Poledne', h: 't=20&' + D },
  cely: { jm: 'Celý útes, široký displej (#cely)', h: 't=20&' + D + '&oddal=1', okno: [960, 600] },
  celyVysoky: { jm: 'Celý útes, vysoký displej (#cely)', h: 't=20&' + D + '&oddal=1', okno: [430, 620] },
  kameraVlevo: { jm: 'Volná kamera, −45°', h: 't=20&' + D, n: 40, co: { 2: { tazeni: [0.7, 0.5, 0.2, 0.5] } } },
  kameraVpravo: { jm: 'Volná kamera, +45°', h: 't=20&' + D, n: 40, co: { 2: { tazeni: [0.2, 0.5, 0.7, 0.5] } } },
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
// volná kamera na ±45° v jiných hloubkách a vzdálenostech (#52); že v obraze není díra, hlídá tests/camera-angles.mjs
Object.assign(SCENY, {
  kameraVlevoDole: {
    jm: 'Volná kamera, −45° u dna',
    h: 't=20&' + D + '&kam=0,-108',
    n: 90,
    co: { 2: { tazeni: [0.7, 0.5, 0.2, 0.5] } },
  },
  kameraVlevoCely: {
    jm: 'Volná kamera, −45°, celý útes',
    h: 't=20&' + D,
    n: 240,
    co: { 2: { tazeni: [0.7, 0.5, 0.2, 0.5] }, 4: { kolecko: 300, ctrl: true } },
  },
  kameraVpravoCely: {
    jm: 'Volná kamera, +45°, celý útes',
    h: 't=20&' + D,
    n: 240,
    co: { 2: { tazeni: [0.2, 0.5, 0.7, 0.5] }, 4: { kolecko: 300, ctrl: true } },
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
// Kreslení procesorem: všude stejné, ale pomalé.
const PREP_SW = [
  '--enable-unsafe-webgpu',
  '--use-webgpu-adapter=swiftshader',
  '--use-angle=swiftshader',
  '--enable-features=Vulkan',
  '--use-vulkan=swiftshader',
  '--enable-unsafe-swiftshader',
  '--ignore-gpu-blocklist',
  '--disable-gpu-watchdog',
];
// Na Macu kreslí testy skutečná grafika (Metal), je to mnohem rychlejší.
// UTES_SOFTWARE=1 vynutí procesor, jinde než na Macu platí vždy.
export const PREP =
  process.platform == 'darwin' && !process.env.UTES_SOFTWARE
    ? ['--enable-unsafe-webgpu', '--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--disable-gpu-watchdog']
    : PREP_SW;
export const stranka = () => {
  let s = fs.readFileSync(TADY + '/../utes-web.html', 'utf8');
  const k = 'requestAnimationFrame(smycka)})</script>';
  if (!s.includes(k) || !s.includes('PEC = 4096')) throw Error('sestavení se změnilo');
  return s
    .replace('PEC = 4096', 'PEC = ' + PEC)
    .replace(
      k,
      `window.__jadro=gl.jadro||'WebGL2';window.__manta=u=>{HOST.u=u};window.__stav=()=>JSON.stringify([T,TK,kam.x,kam.y,[...VP],RYBY.map(F=>[F.p,F.f,F.PLV,F.OH,F.fl]),HEJNA.map(h=>h.F.map(F=>[F.p,F.f,F.PLV])),ZRNA.map(z=>z.p),HOST&&[HOST.p,HOST.t],NEPO&&[NEPO.typ,NEPO.p],MERIT,OBRAZY.map(m=>[m.klic,m.vyd,m.hot])]);` +
        k,
    );
};
async function jedno(jmeno, jadro, port) {
  const S = SCENY[jmeno],
    // Při dvojnásobném rozlišení se jádra na Metalu liší víc, než mez dovoluje: zatím procesorem.
    b = await chromium.launch({ args: S.dpr ? PREP_SW : PREP }),
    ch = [];
  try {
    const okno = S.okno || [960, 600],
      p = await b.newPage({ viewport: { width: okno[0], height: okno[1] }, deviceScaleFactor: S.dpr || 1 });
    p.setDefaultTimeout(6e5);
    p.on('console', (m) => {
      const t = m.text();
      if (m.type() == 'error' && !/404/.test(t)) ch.push(t.slice(0, 300));
    });
    p.on('pageerror', (e) => ch.push(e.message));
    await p.addInitScript(ZAC);
    await p.goto(
      `http://localhost:${port}/?${jadro == 'webgl' ? 'webgl&' : ''}${REZIM}#${S.h}${/mer=/.test(S.h) ? '' : '&mer=1'}`,
    );
    await p.waitForFunction(() => window.__cekaj && __cekaj() && window.__stav, null, { polling: 100 });
    const kdo = await p.evaluate(() => __jadro),
      n = S.n || 3,
      st = [];
    let foto;
    for (let i = 1; i <= n; i++) {
      const c = (S.co || {})[i];
      if (c?.okno) await p.setViewportSize({ width: c.okno[0], height: c.okno[1] });
      const r = await p.evaluate(
        async ([c, f]) => {
          if (c?.manta) __manta(c.manta);
          if (c?.kolo) dispatchEvent(new WheelEvent('wheel', { deltaY: c.kolo }));
          if (c?.kolecko) 
            dispatchEvent(new WheelEvent('wheel', { deltaY: c.kolecko, ctrlKey: !!c.ctrl, cancelable: true }));
          if (c?.tazeni) {
            const [a, b, d, e] = c.tazeni,
              x = a * innerWidth,
              y = b * innerHeight,
              q = { bubbles: true, cancelable: true, isPrimary: true, pointerId: 1, pointerType: 'mouse' };
            dispatchEvent(new PointerEvent('pointerdown', { ...q, clientX: x, clientY: y }));
            dispatchEvent(new PointerEvent('pointermove', { ...q, clientX: d * innerWidth, clientY: e * innerHeight }));
            dispatchEvent(new PointerEvent('pointerup', { ...q, clientX: d * innerWidth, clientY: e * innerHeight }));
          }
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
          return __krok(f);
        },
        [c, i == n],
      );
      st.push(r[1]);
      if (r[0]) foto = Buffer.from(r[0].split(',')[1], 'base64');
    }
    await new Promise((r) => setTimeout(r, 300));
    const cas = await p.evaluate(
      () => __casy.slice(-10).sort((a, b) => a - b)[Math.floor(Math.min(10, __casy.length) / 2)],
    );
    fs.writeFileSync(`${VEN}/${jmeno}-${jadro}.png`, foto);
    return { kdo, st, ch, cas };
  } finally {
    await b.close();
  }
}
// rozdíl dvou PNG počítá prohlížeč, aby nebyla potřeba žádná knihovna
async function rozdil(jmeno) {
  const b = await chromium.launch();
  try {
    const p = await b.newPage(),
      U = (j) => 'data:image/png;base64,' + fs.readFileSync(`${VEN}/${jmeno}-${j}.png`).toString('base64');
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
    await b.close();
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
  const J = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(SCENY);
  let spatne = 0;
  for (const j of J) {
    try {
      const [a, b] = [await jedno(j, 'webgl', port), await jedno(j, 'webgpu', port)],
        r = await rozdil(j),
        k = a.st.findIndex((x, i) => x !== b.st[i]);
      Object.assign(r, {
        jmeno: j,
        popis: SCENY[j].jm,
        adresa: SCENY[j].h,
        snimku: a.st.length,
        stavStejny: k < 0 && a.st.length == b.st.length,
        chyby: [...a.ch, ...b.ch],
        jadra: [a.kdo, b.kdo],
        js: [a.cas, b.cas],
        pec: +PEC,
      });
      r.ok =
        !r.chyba &&
        r.stavStejny &&
        !r.chyby.length &&
        a.kdo == 'WebGL2' &&
        b.kdo == 'WebGPU' &&
        r.prumer < 1 &&
        r.nad8 < 0.005;
      fs.writeFileSync(`${VEN}/${j}.json`, JSON.stringify(r, null, 1));
      if (!r.ok) spatne++;
      console.log(
        r.ok ? 'OK   ' : 'CHYBA',
        j.padEnd(9),
        r.chyba ||
          `průměr ${r.prumer.toFixed(3)}/255  PSNR ${r.psnr.toFixed(1)} dB  >8: ${(r.nad8 * 100).toFixed(3)} %  max ${r.max}  stav ${r.stavStejny ? 'shodný' : 'JINÝ od snímku ' + (k + 1)}  snímků ${r.snimku}  JS ${a.cas.toFixed(1)}/${b.cas.toFixed(1)} ms`,
        r.chyby.slice(0, 3).join(' | '),
      );
    } catch (e) {
      spatne++;
      console.log('CHYBA', j, e.message.slice(0, 400));
    }
  }
  srv.close();
  process.exit(spatne ? 1 : 0);
}
