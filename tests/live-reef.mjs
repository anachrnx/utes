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
// It is a plain object and the functions have a fixed number of arguments on purpose: on a dictionary one (Object.create(null, …)) and with ...c the life of the reef takes a third longer.
const MATH = {};
for (const k of Object.getOwnPropertyNames(Math)) MATH[k] = Math[k];
for (const f of [
  'sin',
  'cos',
  'tan',
  'asin',
  'acos',
  'atan',
  'exp',
  'expm1',
  'log',
  'log2',
  'log10',
  'cbrt',
  'sinh',
  'cosh',
  'tanh',
])
  MATH[f] = new Function('original', 'fround', 'return (a) => fround(original(a))')(Math[f], Math.fround); // each separately so that V8 inlines it
for (const f of ['atan2', 'pow'])
  MATH[f] = new Function('original', 'fround', 'return (a, b) => fround(original(a, b))')(Math[f], Math.fround);
{
  // hypot from V8 creates an array for every call. Here is the same computation (scale by the largest member, Kahan sum) without it;
  // if another version of Node computed it differently, a sample shows it and the original stays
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
    two = (a, b) => {
      a = abs(a);
      b = abs(b);
      const m = a > b ? a : b;
      if (!(m > 0 && m < Infinity)) return hypot(a, b);
      a /= m;
      b /= m;
      return sqrt(a * a + b * b) * m;
    };
  let equally = true;
  for (let i = 1, n = 7; i < 3000 && equally; i++) {
    const r = () => ((n = (n * 16807) % 2147483647) / 2147483647 - 0.5) * 10 ** ((i % 9) - 4),
      [a, b, c] = [r(), r(), i % 3 ? r() : 0];
    equally = tri(a, b, c) === hypot(a, b, c) && two(a, b) === hypot(a, b);
  }
  MATH.hypot = function (a, b, c) {
    const n = arguments.length;
    if (equally && n == 3) return fround(tri(a, b, c));
    if (equally && n == 2) return fround(two(a, b));
    return fround(hypot(...arguments));
  };
}
// Controls: controls: [width, height] gives the reef a display, real event listeners and a clock that only the inserted code moves.
// SEND(type, {...}) sends an event the same way as a browser, CLOCK.step(ms) moves the time and the timers.
const controlsFor = ([w, h]) => {
  let t = 1000,
    timers = [];
  const listeners = {},
    window = {
      innerWidth: w,
      innerHeight: h,
      screen: { width: w, height: h },
      Node: class {},
      performance: { now: () => t },
      addEventListener: (type, f, o) => (listeners[type] ||= []).push([f, o === true || !!(o && o.capture)]),
      CLOCK: {
        turnedOn: false, // loading the reef does not depend on time, timers run in it right away
        now: () => t,
        step: (ms) => {
          t += ms;
          for (const c of timers.filter((c) => c.t <= t)) if (timers.includes(c)) (window.clearTimeout(c), c.f());
        },
      },
      setTimeout: (f, ms = 0) => {
        const c = { f, t: t + ms };
        if (window.CLOCK.turnedOn) timers.push(c);
        else setImmediate(f);
        return c;
      },
      clearTimeout: (c) => (timers = timers.filter((x) => x !== c)),
      SEND: (type, e) => {
        let stopped = false;
        const u = {
          type,
          target: null,
          isPrimary: true,
          pointerId: 1,
          pointerType: 'touch',
          timeStamp: t,
          deltaX: 0,
          deltaY: 0,
          deltaMode: 0,
          ctrlKey: false,
          shiftKey: false,
          movementX: 0,
          movementY: 0,
          preventDefault() {},
          stopPropagation() {},
          stopImmediatePropagation: () => (stopped = true),
          ...e,
        };
        for (const [f] of [...(listeners[type] || [])].sort((a, b) => b[1] - a[1])) if (!stopped) f(u);
      },
    };
  return window;
};
// One function instead of vm: the globals are its parameters and the code runs as fast as in a browser. All the state of the reef appears only when it is called,
// so the same one can be used for another reef with the same inserted code (another seed, another address): V8 has it warmed up and the reef starts much sooner.
let compiled = null;
const compile = (globals, code) => {
  const key = globals + '\n' + code;
  if (compiled?.key != key) compiled = { key, f: new Function(...globals, code) };
  return compiled.f;
};
// the address is the part after #, the code is put at the end of the reef and sees everything inside; what it assigns to window.OUT_DIR is returned
export async function launchReef(address, code, { seed = 1, html = HTML, controls = null, window: extra = {} } = {}) {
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
  const math = { ...MATH };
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
    location: {
      hash: '#' + address,
      search: '?webgl' + (process.env.SAVING ? '&saving=' + process.env.SAVING : ''),
      protocol: 'file:',
      href: 'file:///utes',
      reload() {},
    },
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
    ...(controls && controlsFor(controls)),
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
  compile(Object.keys(window), scriptTags.join('\n'))(...Object.values(window));
  await wait;
  return window.OUT_DIR;
}

// the same in its own thread: reefs do not depend on each other, so several run at once.
// scripts/test.mjs says how many in LIVE_REEF_WORKERS, so that threads do not multiply with the number of parallel tests; a test alone may have four
// A thread does not end after a reef and takes another one, preferably with the same code (see compile). Idle ones do not hold the test at the end.
const AT_ONCE = Math.max(1, +process.env.LIVE_REEF_WORKERS || Math.min(4, os.availableParallelism() - 1)),
  queueList = [],
  threads = [];
const next = () => {
  while (queueList.length) {
    let v = threads.find((v) => !v.task && queueList.some((u) => u.task[1] == v.code)) || threads.find((v) => !v.task);
    if (!v) {
      if (threads.length >= AT_ONCE) return;
      threads.push((v = newThread()));
    }
    const i = Math.max(
      0,
      queueList.findIndex((u) => u.task[1] == v.code),
    );
    [v.task] = queueList.splice(i, 1);
    v.code = v.task.task[1];
    v.w.ref();
    v.w.postMessage(v.task.task);
  }
};
const newThread = () => {
  const v = { w: new Worker(new URL(import.meta.url), { workerData: { reef: true } }) },
    end = (how, what) => {
      const u = v.task;
      v.task = null;
      v.w.unref();
      u?.[how](what);
    },
    gone = (e) => {
      const i = threads.indexOf(v);
      if (i >= 0) threads.splice(i, 1);
      end('ne', e);
      next();
    };
  v.w.on('message', ({ out, error }) => {
    // after an error the reef could have stayed half done, the next one gets a clean thread
    if (error) return (gone(error), v.w.terminate());
    end('ok', out);
    next();
  });
  v.w.on('error', gone);
  v.w.on('exit', () => gone(Error('the reef ended without a result')));
  return v;
};
export const launchBeside = (...task) =>
  new Promise((ok, ne) => {
    if (isMainThread) process.chdir(REPO_ROOT); // the build reads files relative to the folder and a thread must not change it
    queueList.push({ task, ok, ne });
    next();
  });
if (!isMainThread && workerData?.reef)
  parentPort.on('message', async (task) => {
    try {
      parentPort.postMessage({ out: await launchReef(...task) });
    } catch (error) {
      parentPort.postMessage({ error });
    }
  });
