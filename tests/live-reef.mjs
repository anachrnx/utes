// Spustí celý útes v Node bez prohlížeče a bez kreslení: WebGL i stránku nahrazují atrapy,
// takže běží jen život útesu a dvacet minut se odehraje za pár desítek vteřin. Používá ho třeba tests/ecosystem.mjs.
// Kód bere rovnou ze src/ a sítě z data/, sestavovat není potřeba. LIVE_REEF_HTML=utes-web.html (nebo volba html) pustí hotové sestavení.
import fs from 'fs';
import path from 'path';
import os from 'os';
import { fileURLToPath } from 'url';
import { Worker, isMainThread, parentPort, workerData } from 'worker_threads';
const KORE = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'),
  HTML = process.env.LIVE_REEF_HTML ? path.resolve(process.env.LIVE_REEF_HTML) : null;
// zdroje složené jako stránka, ale bez zabalených dat a obrázků; v jednom vlákně se skládají jen jednou
let zeZdroju = null;
const nactiZdroje = async () => {
  if (isMainThread) process.chdir(KORE);
  const { page, sit } = await import('../scripts/build.mjs'),
    { MESHES } = await import('../scripts/assets.mjs');
  const surove = Object.fromEntries(Object.keys(MESHES).map((n) => [n, sit(n)]));
  return { html: page({ files: {}, web: null, layouts: {}, surova: true }), surove };
};

// atrapa, na které jde cokoli zavolat, přečíst i nastavit
const atrapa = (vlastni = {}) => {
  const f = function () {};
  return new Proxy(f, {
    get: (_, k) => {
      if (k in vlastni) return vlastni[k];
      if (k === Symbol.toPrimitive) return () => 0;
      if (k === Symbol.iterator) return [][Symbol.iterator].bind([]);
      if (k === 'then') return undefined;
      return (vlastni[k] = atrapa());
    },
    set: (_, k, v) => ((vlastni[k] = v), true),
    has: () => true,
    apply: () => atrapa(),
    construct: () => atrapa(),
  });
};
const JEN_WEBGPU = /^(jadro|spustRoury|zaznamRour|roury|vynechane|pripravRoury|dokresleno)$/;
// kontext WebGL2: konstanty jsou čísla, shadery vždy projdou a uniformy se vyčtou z jejich textu
const jadro = () => {
  const vlastni = {
    ACTIVE_UNIFORMS: 2,
    TIMEOUT_EXPIRED: 3,
    getExtension: () => ({}),
    createShader: () => ({ zdroj: '' }),
    shaderSource: (s, t) => (s.zdroj = t),
    createProgram: () => ({ U: [], S: [] }),
    attachShader: (p, s) => {
      p.S.push(s.zdroj);
      for (const m of s.zdroj.matchAll(/\buniform\s+(?:(?:high|medium|low)p\s+)?\w+\s+([^;]+);/g))
        for (const j of m[1].split(',')) p.U.push(j.trim().replace(/\[.*/, ''));
    },
    getProgramParameter: (p, co) => (co == 2 ? p.U.length : 1),
    getActiveUniform: (p, i) => ({ name: p.U[i], type: 1 }),
    getUniformLocation: () => 0,
  };
  return new Proxy(vlastni, {
    get: (o, k) => {
      if (k in o || typeof k != 'string' || JEN_WEBGPU.test(k)) return o[k];
      if (/^[A-Z0-9_]+$/.test(k)) return 1;
      if (/^(getShaderParameter|getParameter|checkFramebufferStatus|clientWaitSync)$/.test(k)) return () => 1;
      if (/InfoLog$/.test(k)) return () => '';
      if (/^(create|fenceSync)/.test(k)) return () => ({});
      return () => undefined;
    },
  });
};

// sin, exp a podobné se zaokrouhlí jako v prohlížeči se #semeno= (src/random.js), jinak by tam stejné semeno dalo jiný příběh
// Je to obyčejný objekt a funkce mají pevný počet argumentů schválně: na slovníkovém (Object.create(null, …)) a s ...c běží život útesu o třetinu déle.
const MATH = {};
for (const k of Object.getOwnPropertyNames(Math)) MATH[k] = Math[k];
for (const f of ['sin', 'cos', 'tan', 'asin', 'acos', 'atan', 'exp', 'expm1', 'log', 'log2', 'log10', 'cbrt', 'sinh', 'cosh', 'tanh'])
  MATH[f] = new Function('puvodni', 'fround', 'return (a) => fround(puvodni(a))')(Math[f], Math.fround); // každá zvlášť, ať je V8 vloží
for (const f of ['atan2', 'pow']) MATH[f] = new Function('puvodni', 'fround', 'return (a, b) => fround(puvodni(a, b))')(Math[f], Math.fround);
{
  // hypot z V8 si na každé volání zakládá pole. Tady je tentýž výpočet (měřítko největším členem, Kahanův součet) bez něj;
  // kdyby ho jiná verze Node počítala jinak, pozná se to na vzorku a zůstane původní
  const { hypot, fround, abs, sqrt } = Math,
    tri = (a, b, c) => {
      a = abs(a);
      b = abs(b);
      c = abs(c);
      const m = a > b ? (a > c ? a : c) : b > c ? b : c;
      if (!(m > 0 && m < Infinity)) return hypot(a, b, c);
      a /= m;
      b /= m;
      c /= m;
      const s = a * a,
        x = b * b,
        t = s + x;
      return sqrt(t + (c * c - (t - s - x))) * m;
    },
    dva = (a, b) => {
      a = abs(a);
      b = abs(b);
      const m = a > b ? a : b;
      if (!(m > 0 && m < Infinity)) return hypot(a, b);
      a /= m;
      b /= m;
      return sqrt(a * a + b * b) * m;
    };
  let stejne = true;
  for (let i = 1, n = 7; i < 3000 && stejne; i++) {
    const r = () => ((n = (n * 16807) % 2147483647) / 2147483647 - 0.5) * 10 ** ((i % 9) - 4),
      [a, b, c] = [r(), r(), i % 3 ? r() : 0];
    stejne = tri(a, b, c) === hypot(a, b, c) && dva(a, b) === hypot(a, b);
  }
  MATH.hypot = function (a, b, c) {
    const n = arguments.length;
    if (stejne && n == 3) return fround(tri(a, b, c));
    if (stejne && n == 2) return fround(dva(a, b));
    return fround(hypot(...arguments));
  };
}
// Ovládání: ovladani: [šířka, výška] dá útesu displej, skutečné posluchače událostí a hodiny, které posouvá jen vložený kód.
// POSLI(typ, {...}) pošle událost stejnou cestou jako prohlížeč, HODINY.krok(ms) posune čas i časovače.
const ovladaci = ([w, h]) => {
  let t = 1000,
    casovace = [];
  const posluchaci = {},
    okno = {
      innerWidth: w,
      innerHeight: h,
      screen: { width: w, height: h },
      Node: class {},
      performance: { now: () => t },
      addEventListener: (typ, f, o) => (posluchaci[typ] ||= []).push([f, o === true || !!(o && o.capture)]),
      HODINY: {
        zapnute: false, // načítání útesu na čase nezávisí, časovače v něm proběhnou hned
        ted: () => t,
        krok: (ms) => {
          t += ms;
          for (const c of casovace.filter((c) => c.t <= t)) if (casovace.includes(c)) okno.clearTimeout(c), c.f();
        },
      },
      setTimeout: (f, ms = 0) => {
        const c = { f, t: t + ms };
        if (okno.HODINY.zapnute) casovace.push(c);
        else setImmediate(f);
        return c;
      },
      clearTimeout: (c) => (casovace = casovace.filter((x) => x !== c)),
      POSLI: (type, e) => {
        let dost = false;
        const u = {
          type, target: null, isPrimary: true, pointerId: 1, pointerType: 'touch', timeStamp: t,
          deltaX: 0, deltaY: 0, deltaMode: 0, ctrlKey: false, shiftKey: false, movementX: 0, movementY: 0,
          preventDefault() {}, stopPropagation() {}, stopImmediatePropagation: () => (dost = true), ...e,
        };
        for (const [f] of [...(posluchaci[type] || [])].sort((a, b) => b[1] - a[1])) if (!dost) f(u);
      },
    };
  return okno;
};
// Jedna funkce místo vm: globály jsou její parametry a kód běží stejně rychle jako v prohlížeči. Všechen stav útesu vzniká až jejím zavoláním,
// takže se tatáž dá použít pro další útes se stejným vloženým kódem (jiné semeno, jiná adresa): V8 ji už má zahřátou a útes se rozběhne mnohem dřív.
let prelozeno = null;
const preloz = (globaly, kod) => {
  const klic = globaly + '\n' + kod;
  if (prelozeno?.klic != klic) prelozeno = { klic, f: new Function(...globaly, kod) };
  return prelozeno.f;
};
// adresa je část za #, kod se vloží na konec útesu a vidí všechno uvnitř; co přiřadí do window.VEN, to se vrátí
export async function spustUtes(adresa, kod, { semeno = 1, html = HTML, ovladani = null, okno: navic = {} } = {}) {
  const zdroj = html ? null : await (zeZdroju ||= nactiZdroje()),
    s = html ? fs.readFileSync(html, 'utf8') : zdroj.html,
    skripty = [...s.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((m) => m[1]),
    konec = 'requestAnimationFrame(smycka)})';
  if (skripty.length != 3 || !skripty.at(-1).endsWith(konec)) throw Error('sestavení se změnilo');
  if (zdroj) skripty[1] = 'const SOUBORY={},STAZENO={...window.SUROVE};'; // místo stahování
  skripty[skripty.length - 1] =
    skripty.at(-1).slice(0, -konec.length) + kod + '\n;window.HOTOVO()}).catch(e=>window.HOTOVO(e))';
  const D0 = 1798000000000 + semeno * 7919;
  let nahoda = semeno * 48271;
  const cas = class extends Date {
    constructor(...a) {
      a.length ? super(...a) : super(D0);
    }
    static now() {
      return D0;
    }
  };
  const math = { ...MATH };
  math.random = () => (nahoda = (nahoda * 16807) % 2147483647) / 2147483647;
  const g = jadro(),
    platno = () =>
      atrapa({
        width: 960,
        height: 600,
        clientWidth: 960,
        clientHeight: 600,
        getContext: (k) =>
          k == '2d' ? atrapa({ getImageData: (x, y, w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }) }) : g,
      }),
    prvky = new Map(),
    prvek = (id) => (prvky.has(id) || prvky.set(id, id == 'c' ? platno() : atrapa({ value: '0' })), prvky.get(id));
  let hotovo,
    bezi = true;
  const cekej = new Promise((ok, ne) => (hotovo = (e) => ((bezi = false), e ? ne(e) : ok())));
  // USPORA=1 (0, auto) před příkazem pustí útes v daném režimu úspor
  const okno = {
    performance: { now: () => 1000 },
    Date: cas,
    Math: math,
    innerWidth: 960,
    innerHeight: 600,
    devicePixelRatio: 1,
    screen: { width: 960, height: 600 },
    navigator: { userAgent: 'node', maxTouchPoints: 0, language: 'cs' },
    location: { hash: '#' + adresa, search: '?webgl' + (process.env.USPORA ? '&uspora=' + process.env.USPORA : ''), protocol: 'file:', href: 'file:///utes', reload() {} },
    localStorage: { getItem: () => null, setItem() {}, removeItem() {} },
    sessionStorage: { getItem: () => null, setItem() {}, removeItem() {} },
    matchMedia: () => ({ matches: false, addEventListener() {} }),
    getComputedStyle: () => atrapa(),
    fetch: () => Promise.reject(Error('bez sítě')),
    addEventListener() {},
    dispatchEvent() {},
    scrollTo() {},
    // po načtení už se nic samo neděje, čas posouvá jen vložený kód
    requestAnimationFrame: (f) => (bezi && setImmediate(() => f(1000)), 1),
    setTimeout: (f) => (bezi && setImmediate(f), 1),
    clearTimeout() {},
    setInterval: () => 0,
    clearInterval() {},
    AudioContext: atrapa(),
    HOTOVO: hotovo,
    // útes si data smí přepsat (#lab=), proto kopie
    SUROVE: zdroj && Object.fromEntries(Object.entries(zdroj.surove).map(([n, u]) => [n, new Uint8Array(u)])),
    ...(ovladani && ovladaci(ovladani)),
    ...navic,
    document: atrapa({
      images: [],
      hidden: false,
      getElementById: prvek,
      createElement: (t) => (t == 'canvas' ? platno() : atrapa()),
      querySelectorAll: () => [],
      addEventListener() {},
    }),
  };
  okno.window = okno.self = okno;
  preloz(Object.keys(okno), skripty.join('\n'))(...Object.values(okno));
  await cekej;
  return okno.VEN;
}

// totéž ve vlastním vlákně: útesy na sobě nezávisejí, takže jich běží několik najednou.
// Kolik, řekne scripts/test.mjs v LIVE_REEF_WORKERS, aby se vlákna nenásobila s počtem souběžných testů; samostatný test jich smí mít čtyři
// Vlákno po útesu nekončí a vezme další, nejradši se stejným kódem (viz preloz). Nečinné test na konci nedrží.
const NARAZ = Math.max(1, +process.env.LIVE_REEF_WORKERS || Math.min(4, os.availableParallelism() - 1)),
  fronta = [],
  vlakna = [];
const dalsi = () => {
  while (fronta.length) {
    let v = vlakna.find((v) => !v.uloha && fronta.some((u) => u.uloha[1] == v.kod)) || vlakna.find((v) => !v.uloha);
    if (!v) {
      if (vlakna.length >= NARAZ) return;
      vlakna.push((v = noveVlakno()));
    }
    const i = Math.max(0, fronta.findIndex((u) => u.uloha[1] == v.kod));
    [v.uloha] = fronta.splice(i, 1);
    v.kod = v.uloha.uloha[1];
    v.w.ref();
    v.w.postMessage(v.uloha.uloha);
  }
};
const noveVlakno = () => {
  const v = { w: new Worker(new URL(import.meta.url), { workerData: { utes: true } }) },
    konec = (jak, co) => {
      const u = v.uloha;
      v.uloha = null;
      v.w.unref();
      u?.[jak](co);
    },
    pryc = (e) => {
      const i = vlakna.indexOf(v);
      if (i >= 0) vlakna.splice(i, 1);
      konec('ne', e);
      dalsi();
    };
  v.w.on('message', ({ ven, chyba }) => {
    // po chybě mohl útes zůstat napůl, další dostane čisté vlákno
    if (chyba) return pryc(chyba), v.w.terminate();
    konec('ok', ven);
    dalsi();
  });
  v.w.on('error', pryc);
  v.w.on('exit', () => pryc(Error('útes skončil bez výsledku')));
  return v;
};
export const spustVedle = (...uloha) =>
  new Promise((ok, ne) => {
    if (isMainThread) process.chdir(KORE); // sestavení čte soubory podle složky a vlákno si ji změnit nesmí
    fronta.push({ uloha, ok, ne });
    dalsi();
  });
if (!isMainThread && workerData?.utes)
  parentPort.on('message', async (uloha) => {
    try {
      parentPort.postMessage({ ven: await spustUtes(...uloha) });
    } catch (chyba) {
      parentPort.postMessage({ chyba });
    }
  });
