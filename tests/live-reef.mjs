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
const MATH = Object.create(null, Object.getOwnPropertyDescriptors(Math));
for (const f of ['sin', 'cos', 'tan', 'asin', 'acos', 'atan', 'atan2', 'exp', 'expm1', 'log', 'log2', 'log10', 'pow', 'hypot', 'cbrt', 'sinh', 'cosh', 'tanh']) {
  const puvodni = Math[f];
  MATH[f] = (a, b, ...c) => Math.fround(b === undefined ? puvodni(a) : puvodni(a, b, ...c));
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
  const math = Object.create(null, Object.getOwnPropertyDescriptors(MATH));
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
  // jedna funkce místo vm: globály jsou její parametry a kód běží stejně rychle jako v prohlížeči
  new Function(...Object.keys(okno), skripty.join('\n'))(...Object.values(okno));
  await cekej;
  return okno.VEN;
}

// totéž ve vlastním vlákně: útesy na sobě nezávisejí, takže jich běží několik najednou.
// Kolik, řekne scripts/test.mjs v LIVE_REEF_WORKERS, aby se vlákna nenásobila s počtem souběžných testů; samostatný test jich smí mít čtyři
const NARAZ = Math.max(1, +process.env.LIVE_REEF_WORKERS || Math.min(4, os.availableParallelism() - 1)),
  fronta = [];
let bezicich = 0;
const dalsi = () => {
  if (bezicich >= NARAZ || !fronta.length) return;
  const { uloha, ok, ne } = fronta.shift();
  bezicich++;
  let hotovo = false;
  const w = new Worker(new URL(import.meta.url), { workerData: { utes: uloha } });
  w.once('message', (v) => ((hotovo = true), ok(v), w.terminate()));
  w.once('error', ne);
  w.once('exit', () => {
    if (!hotovo) ne(Error('útes skončil bez výsledku'));
    bezicich--;
    dalsi();
  });
};
export const spustVedle = (...uloha) =>
  new Promise((ok, ne) => {
    if (isMainThread) process.chdir(KORE); // sestavení čte soubory podle složky a vlákno si ji změnit nesmí
    fronta.push({ uloha, ok, ne });
    dalsi();
  });
if (!isMainThread && workerData?.utes) parentPort.postMessage(await spustUtes(...workerData.utes));
