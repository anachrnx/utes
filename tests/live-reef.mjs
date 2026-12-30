// Runs the whole reef in Node without a browser and without drawing: mocks replace WebGL and the page,
// so only the life of the reef runs and twenty minutes play out in a few tens of seconds. tests/ecosystem.mjs uses it, for example.
// It takes the code straight from src/ and the meshes from data/, no build is needed. LIVE_REEF_HTML=utes-web.html (or the option html) runs a finished build.
import fs from 'fs';
import path from 'path';
import os from 'os';
import { fileURLToPath } from 'url';
import { Worker, isMainThread, parentPort, workerData } from 'worker_threads';
const REPO_ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'),
  HTML = process.env.LIVE_REEF_HTML ? path.resolve(process.env.LIVE_REEF_HTML) : null;
// sources put together like the page, but without packed data and images; in one thread they are put together only once
let fromSources = null;
const loadSources = async () => {
  if (isMainThread) process.chdir(REPO_ROOT);
  const { page, meshOf } = await import('../scripts/build.mjs'),
    { MESHES } = await import('../scripts/assets.mjs');
  const raw = Object.fromEntries(Object.keys(MESHES).map((n) => [n, meshOf(n)]));
  return { html: page({ files: {}, web: null, layouts: {}, isRaw: true }), raw };
};

// a mock on which anything can be called, read and set
const mock = (custom = {}) => {
  const f = function () {};
  return new Proxy(f, {
    get: (_, k) => {
      if (k in custom) return custom[k];
      if (k === Symbol.toPrimitive) return () => 0;
      if (k === Symbol.iterator) return [][Symbol.iterator].bind([]);
      if (k === 'then') return undefined;
      return (custom[k] = mock());
    },
    set: (_, k, v) => ((custom[k] = v), true),
    has: () => true,
    apply: () => mock(),
    construct: () => mock(),
  });
};
const WEBGPU_ONLY = /^(engine|launchPipelines|pipelineRecord|pipelines|omitted|preparePipelines|drawnDone)$/;
// WebGL2 context: constants are numbers, shaders always pass and uniforms are read from their text
const engine = () => {
  const custom = {
    ACTIVE_UNIFORMS: 2,
    TIMEOUT_EXPIRED: 3,
    getExtension: () => ({}),
    createShader: () => ({ source: '' }),
    shaderSource: (s, t) => (s.source = t),
    createProgram: () => ({ U: [], S: [] }),
    attachShader: (p, s) => {
      p.S.push(s.source);
      for (const m of s.source.matchAll(/\buniform\s+(?:(?:high|medium|low)p\s+)?\w+\s+([^;]+);/g))
        for (const j of m[1].split(',')) p.U.push(j.trim().replace(/\[.*/, ''));
    },
    getProgramParameter: (p, what) => (what == 2 ? p.U.length : 1),
    getActiveUniform: (p, i) => ({ name: p.U[i], type: 1 }),
    getUniformLocation: () => 0,
  };
  return new Proxy(custom, {
    get: (o, k) => {
      if (k in o || typeof k != 'string' || WEBGPU_ONLY.test(k)) return o[k];
      if (/^[A-Z0-9_]+$/.test(k)) return 1;
      if (/^(getShaderParameter|getParameter|checkFramebufferStatus|clientWaitSync)$/.test(k)) return () => 1;
      if (/InfoLog$/.test(k)) return () => '';
      if (/^(create|fenceSync)/.test(k)) return () => ({});
      return () => undefined;
    },
  });
};

// sin, exp and the like are rounded as in the browser with #seed= (src/random.js), otherwise the same seed would give another story there
const MATH = Object.create(null, Object.getOwnPropertyDescriptors(Math));
for (const f of ['sin', 'cos', 'tan', 'asin', 'acos', 'atan', 'atan2', 'exp', 'expm1', 'log', 'log2', 'log10', 'pow', 'hypot', 'cbrt', 'sinh', 'cosh', 'tanh']) {
  const original = Math[f];
  MATH[f] = (a, b, ...c) => Math.fround(b === undefined ? original(a) : original(a, b, ...c));
}
// the address is the part after #, the code is put at the end of the reef and sees everything inside; what it assigns to window.OUT_DIR is returned
export async function launchReef(address, code, { seed = 1, html = HTML, window: extra = {} } = {}) {
  const source = html ? null : await (fromSources ||= loadSources()),
    s = html ? fs.readFileSync(html, 'utf8') : source.html,
    scriptTags = [...s.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((m) => m[1]),
    end = 'requestAnimationFrame(mainLoop)})';
  if (scriptTags.length != 3 || !scriptTags.at(-1).endsWith(end)) throw Error('the build has changed');
  if (source) scriptTags[1] = 'const FILES={},DOWNLOADED={...window.RAW_FILES};'; // instead of downloading
  scriptTags[scriptTags.length - 1] =
    scriptTags.at(-1).slice(0, -end.length) + code + '\n;window.DONE()}).catch(e=>window.DONE(e))';
  const D0 = 1798000000000 + seed * 7919;
  let randomNumber = seed * 48271;
  const time = class extends Date {
    constructor(...a) {
      a.length ? super(...a) : super(D0);
    }
    static now() {
      return D0;
    }
  };
  const math = Object.create(null, Object.getOwnPropertyDescriptors(MATH));
  math.random = () => (randomNumber = (randomNumber * 16807) % 2147483647) / 2147483647;
  const g = engine(),
    canvas = () =>
      mock({
        width: 960,
        height: 600,
        clientWidth: 960,
        clientHeight: 600,
        getContext: (k) =>
          k == '2d' ? mock({ getImageData: (x, y, w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }) }) : g,
      }),
    elems = new Map(),
    elem = (id) => (elems.has(id) || elems.set(id, id == 'c' ? canvas() : mock({ value: '0' })), elems.get(id));
  let finished,
    running = true;
  const wait = new Promise((ok, ne) => (finished = (e) => ((running = false), e ? ne(e) : ok())));
  // SAVING=1 (0, auto) before the command runs the reef in that saving mode
  const window = {
    performance: { now: () => 1000 },
    Date: time,
    Math: math,
    innerWidth: 960,
    innerHeight: 600,
    devicePixelRatio: 1,
    screen: { width: 960, height: 600 },
    navigator: { userAgent: 'node', maxTouchPoints: 0, language: 'cs' },
    location: { hash: '#' + address, search: '?webgl' + (process.env.SAVING ? '&saving=' + process.env.SAVING : ''), protocol: 'file:', href: 'file:///utes', reload() {} },
    localStorage: { getItem: () => null, setItem() {}, removeItem() {} },
    sessionStorage: { getItem: () => null, setItem() {}, removeItem() {} },
    matchMedia: () => ({ matches: false, addEventListener() {} }),
    getComputedStyle: () => mock(),
    fetch: () => Promise.reject(Error('without a network')),
    addEventListener() {},
    dispatchEvent() {},
    scrollTo() {},
    // after loading nothing happens by itself, only the inserted code moves time
    requestAnimationFrame: (f) => (running && setImmediate(() => f(1000)), 1),
    setTimeout: (f) => (running && setImmediate(f), 1),
    clearTimeout() {},
    setInterval: () => 0,
    clearInterval() {},
    AudioContext: mock(),
    DONE: finished,
    // the reef may overwrite its data (#lab=), hence a copy
    RAW_FILES: source && Object.fromEntries(Object.entries(source.raw).map(([n, u]) => [n, new Uint8Array(u)])),
    ...extra,
    document: mock({
      images: [],
      hidden: false,
      getElementById: elem,
      createElement: (t) => (t == 'canvas' ? canvas() : mock()),
      querySelectorAll: () => [],
      addEventListener() {},
    }),
  };
  window.window = window.self = window;
  // one function instead of vm: the globals are its parameters and the code runs as fast as in a browser
  new Function(...Object.keys(window), scriptTags.join('\n'))(...Object.values(window));
  await wait;
  return window.OUT_DIR;
}

// the same in its own thread: reefs do not depend on each other, so several run at once.
// scripts/test.mjs says how many in LIVE_REEF_WORKERS, so that threads do not multiply with the number of parallel tests; a test alone may have four
const AT_ONCE = Math.max(1, +process.env.LIVE_REEF_WORKERS || Math.min(4, os.availableParallelism() - 1)),
  queueList = [];
let runningCount = 0;
const next = () => {
  if (runningCount >= AT_ONCE || !queueList.length) return;
  const { taskOf, ok, ne } = queueList.shift();
  runningCount++;
  let finished = false;
  const w = new Worker(new URL(import.meta.url), { workerData: { reef: taskOf } });
  w.once('message', (v) => ((finished = true), ok(v), w.terminate()));
  w.once('error', ne);
  w.once('exit', () => {
    if (!finished) ne(Error('the reef ended without a result'));
    runningCount--;
    next();
  });
};
export const launchBeside = (...taskOf) =>
  new Promise((ok, ne) => {
    if (isMainThread) process.chdir(REPO_ROOT); // the build reads files relative to the folder and a thread must not change it
    queueList.push({ taskOf, ok, ne });
    next();
  });
if (!isMainThread && workerData?.reef) parentPort.postMessage(await launchReef(...workerData.reef));
