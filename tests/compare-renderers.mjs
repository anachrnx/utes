// Compares both engines (WebGL2 and WebGPU) on the same scenes: node tests/compare-renderers.mjs [--smoke | --full | scene ...]
// --smoke goes only through eight scenes that cover the main drawing paths (on a PR); --full and a run without options go through all.
// It stands on frozen time (#t=…) and on a fake clock, so both sides get the same frames and the difference is only in the engine.
// It checks the picture by pixels and after every frame the exact state of life too (positions and directions of fish, camera, time).
// Needs Playwright with Chrome and a built utes-web.html (npm run build). Output: tests/output/
import { chromium, PREP, PREP_SW } from './browser-pool.mjs';
import http from 'http';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
const HERE = path.dirname(fileURLToPath(import.meta.url)),
  OUT_DIR = process.env.OUT_DIR || HERE + '/output',
  BAKE = process.env.BAKE || '2048'; // baking the coral texture on the processor is slow; BAKE = 4096 is full quality
fs.mkdirSync(OUT_DIR, { recursive: true });
const D = 'state=0&days=60',
  wheelBy = (n) => ({ wheelBy: n }),
  tapAt = (x, y) => ({ tapAt: [x, y] });
// h: address after #, n: how many frames, action: what happens when (wheel, tap, window size, manta moved into the shot), photo: after which frame the picture is taken
export const SCENES = {
  day: { kind: 'Noon', h: 't=20&' + D },
  entire: { kind: 'Whole reef, wide display (#entire)', h: 't=20&' + D + '&zoomOut=1', window: [960, 600] },
  wholeTall: { kind: 'Whole reef, tall display (#entire)', h: 't=20&' + D + '&zoomOut=1', window: [430, 620] },
  cameraLeft: { kind: 'Free camera, −45°', h: 't=20&' + D, n: 90, what: { 2: { keyName: ['ArrowLeft', 23] } } },
  cameraRight: { kind: 'Free camera, +45°', h: 't=20&' + D, n: 90, what: { 2: { keyName: ['ArrowRight', 23] } } },
  cameraNear: { kind: 'Free camera, close-up', h: 't=20&' + D, n: 90, what: { 2: { wheel: -70, ctrl: true } } },
  overcast: { kind: 'Overcast', h: 't=20&state=1&days=60' },
  sunset: { kind: 'Sunset', h: 't=20&state=2&days=60' },
  moon: { kind: 'Full moon, polyps out', h: 't=20&state=3&days=60&at=0,-30' },
  depth: { kind: 'The deep at new moon, flashlight fish', h: 't=20&state=4&days=60&at=0,-108' },
  surface: { kind: 'View towards the surface', h: 't=20&' + D + '&at=0,36' },
  storm: {
    kind: 'Storm, rain on the surface',
    h: 'time=2026-06-20T14:00:00&clouds=1&rain=5&wind=55&days=60&at=0,30&scale=1',
    n: 20,
  },
  neglected: { kind: 'Neglected reef, bleached corals and algae', h: 'time=2026-12-26T11:30:00&clouds=0&days=60&neglectDays=60' },
  old: { kind: 'Old reef, 190 days', h: 't=20&state=0&days=190&at=0,-20' },
  first: { kind: 'First day, new reef', h: 't=20&state=0&days=0&intro=1' },
  turtle: { kind: 'Turtle', h: 'state=0&days=190&turtle=.01&host=16.5', n: 40 },
  manta: { kind: 'Manta', h: 'time=2026-12-26T11:30:00&clouds=0&days=60&manta=.01', n: 40, what: { 10: { manta: 0.55 } } },
  bleaching: {
    kind: 'Ninth day of strong warming, bleached corals',
    h: 'time=2026-12-26T11:30:00&clouds=0&days=60&disturbance=warming&power=1&disturbanceDays=9',
    n: 60, // the disturbance starts only after loading and the picture and light fade for half a second
  },
  starfish: { kind: 'Crown-of-thorns starfish', h: 'time=2026-12-26T11:30:00&clouds=0&days=60&trouble=starfish&at=0,-30', n: 20 },
  net: { kind: 'Fishing net', h: 'time=2026-12-26T11:30:00&clouds=0&days=60&trouble=net', n: 20 },
  bottle: { kind: 'Bottle', h: 'time=2026-12-26T11:30:00&clouds=0&days=60&trouble=bottle', n: 20 },
  spawning: { kind: 'Coral spawning', h: 'state=3&days=60&spawning=1', n: 60 },
  shift: {
    kind: 'In the middle of moving the wall',
    h: D,
    n: 40,
    what: { 8: wheelBy(300), 14: wheelBy(300), 22: wheelBy(300), 28: wheelBy(300) },
  },
  feeding: { kind: 'Feeding fish with a tap', h: D, n: 90, what: { 4: tapAt(0.45, 0.5), 30: tapAt(0.4, 0.45) } },
  motion: { kind: 'Two seconds of swimming', h: D, n: 120 },
  jellyfish: { kind: 'Jellyfish by day', h: D + '&at=0,-20', n: 20, window: [480, 300] },
  jellyfishNight: {
    kind: 'Glowing jellyfish at night',
    h: 'time=2027-01-07T23:30:00&clouds=0&days=60&at=0,-60',
    n: 20,
    window: [480, 300],
  },
  cover: { kind: 'Shelter of a school', h: D + '&atRock=cover', n: 150, window: [480, 300] },
  moray: { kind: 'Moray in its hole and hunting', h: D + '&hunt=moray', n: 30, window: [480, 300] },
  predators: { kind: 'Predators and a school of anthias', h: D + '&tour=grouper,lionfish,jack,anthiasM', n: 12 },
  hunt: { kind: 'Grouper hunting', h: D + '&hunt=grouper&at=0,-20', n: 110, window: [480, 300] },
  collision: { kind: 'Collision with a coral', h: D + '&atRock=collision', n: 700, window: [480, 300] },
  window: { kind: 'After a change of the window size', h: 't=20&' + D, n: 4, what: { 2: { window: [700, 520] } } },
  visit: { kind: 'Fish called from the menu', h: 't=20&' + D + '&tour=coralButterfly,powderTang,parrotfish' },
  retina: { kind: 'Retina display (2×)', h: 't=20&' + D, window: [480, 300], dpr: 2 },
  lensHealth: { kind: 'Coral health lens', h: 't=20&' + D + '&health=1' },
  lensAlgae: { kind: 'Algae lens', h: 't=20&' + D + '&algae=1' },
  above: { kind: 'Above the surface at noon', h: 't=20&' + D + '&above=6' },
  aboveFish: { kind: 'Above the surface, a jumping fish and birds', h: 't=12.6&' + D + '&above=6' },
  aboveSunset: { kind: 'Above the surface at sunset', h: 't=48.95&state=2&days=60&above=6' },
  cutView: { kind: 'Camera exactly on the surface', h: 't=20&' + D + '&above=0' },
  underSurface: { kind: 'Just below the surface', h: 't=20&' + D + '&above=-1.8' },
};
export const SMOKE = ['day', 'moon', 'storm', 'entire', 'cameraNear', 'manta', 'cover', 'above'];
// the free camera at ±45° at other depths and distances (#52); tests/camera-angles.mjs watches that there is no hole in the picture
Object.assign(SCENES, {
  cameraLeftBottom: {
    kind: 'Free camera, −45° at the bottom',
    h: 't=20&' + D + '&at=0,-108',
    n: 90,
    what: { 2: { keyName: ['ArrowLeft', 23] } },
  },
  cameraLeftWhole: {
    kind: 'Free camera, −45°, whole reef',
    h: 't=20&' + D,
    n: 240,
    what: { 2: { keyName: ['ArrowLeft', 23] }, 4: { wheel: 300, ctrl: true } },
  },
  cameraRightWhole: {
    kind: 'Free camera, +45°, whole reef',
    h: 't=20&' + D,
    n: 240,
    what: { 2: { keyName: ['ArrowRight', 23] }, 4: { wheel: 300, ctrl: true } },
  },
});
// SAVING=1 (0, auto) before the command runs the test in that mode; otherwise the mode follows the device, full quality on a computer
export const MODE = process.env.SAVING ? 'saving=' + process.env.SAVING : '';
export const BEGIN = () => {
  // fake clock and manual frames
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
  window.__wait = () => q.length;
  window.__times = [];
  const right = Performance.prototype.now;
  window.__step = async (photo) => {
    t += 1000 / 60;
    const l = q;
    q = [];
    const a = right.call(performance);
    for (const f of l) f(t);
    await null;
    await null;
    __times.push(right.call(performance) - a);
    const o = photo ? document.getElementById('c').toDataURL('image/png') : null;
    if (window.__device) await __device.queue.onSubmittedWorkDone();
    return [o, __state()];
  };
  if (window.GPUAdapter) {
    const o = GPUAdapter.prototype.requestDevice;
    GPUAdapter.prototype.requestDevice = async function (x) {
      return (window.__device = await o.call(this, x));
    };
  }
};
export { PREP };
export const page = () => {
  let s = fs.readFileSync(HERE + '/../utes-web.html', 'utf8');
  const k = 'requestAnimationFrame(mainLoop)})</script>';
  if (!s.includes(k) || !s.includes('BAKE = 4096')) throw Error('the build has changed');
  return s
    .replace('BAKE = 4096', 'BAKE = ' + BAKE)
    .replace(
      k,
      `window.__engine=gl.engine||'WebGL2';window.__manta=u=>{HOST.u=u};window.__state=()=>JSON.stringify([T,TK,whereTo.x,whereTo.y,[...VP],FISH.map(F=>[F.p,F.f,F.SWIM,F.OH,F.fl]),SCHOOLS.map(h=>h.F.map(F=>[F.p,F.f,F.SWIM])),FOOD_GRAINS.map(z=>z.p),HOST&&[HOST.p,HOST.t],TROUBLE&&[TROUBLE.type,TROUBLE.p],RES_SCALE,PICTURES.map(m=>[m.key,m.issued,m.hot])]);` +
        k,
    );
};
// one browser for the whole run, a scene has its own window
const RUNNING = new Map(),
  browser = (args) => {
    const k = args.join();
    if (!RUNNING.has(k)) RUNNING.set(k, chromium.launch({ args }));
    return RUNNING.get(k);
  };
async function oneThing(name, engine, port) {
  const S = SCENES[name],
    // At double resolution the engines differ on Metal more than the limit allows: by the processor for now.
    b = await browser(S.dpr ? PREP_SW : PREP),
    ch = [];
  let p;
  try {
    const windowEl = S.window || [960, 600];
    p = await b.newPage({ viewport: { width: windowEl[0], height: windowEl[1] }, deviceScaleFactor: S.dpr || 1 });
    p.setDefaultTimeout(6e5);
    p.on('console', (m) => {
      const t = m.text();
      if (m.type() == 'error' && !/404/.test(t)) ch.push(t.slice(0, 300));
    });
    p.on('pageerror', (e) => ch.push(e.message));
    await p.addInitScript(BEGIN);
    await p.goto(
      `http://localhost:${port}/?${engine == 'webgl' ? 'webgl&' : ''}${MODE}#${S.h}${/scale=/.test(S.h) ? '' : '&scale=1'}`,
    );
    await p.waitForFunction(() => window.__wait && __wait() && window.__state, null, { polling: 100 });
    const who = await p.evaluate(() => __engine),
      n = S.n || 3,
      st = [];
    let photo;
    for (let i = 1; i <= n; i++) {
      const c = (S.what || {})[i];
      if (c?.window) await p.setViewportSize({ width: c.window[0], height: c.window[1] });
      const r = await p.evaluate(
        async ([c, f]) => {
          if (c?.manta) __manta(c.manta);
          if (c?.wheelBy) dispatchEvent(new WheelEvent('wheel', { deltaY: c.wheelBy }));
          if (c?.wheel) 
            dispatchEvent(new WheelEvent('wheel', { deltaY: c.wheel, ctrlKey: !!c.ctrl, cancelable: true }));
          // one finger drag belongs to the original camera and turns it only a few degrees, the arrows lead to ±45°
          for (let i = 0; i < (c?.keyName?.[1] || 0); i++)
            dispatchEvent(new KeyboardEvent('keydown', { key: c.keyName[0], cancelable: true }));
          if (c?.tapAt) {
            const o = {
              clientX: c.tapAt[0] * innerWidth,
              clientY: c.tapAt[1] * innerHeight,
              isPrimary: true,
              bubbles: true,
            };
            dispatchEvent(new PointerEvent('pointerdown', o));
            dispatchEvent(new PointerEvent('pointerup', o));
          }
          return __step(f);
        },
        [c, i == n],
      );
      st.push(r[1]);
      if (r[0]) photo = Buffer.from(r[0].split(',')[1], 'base64');
    }
    await new Promise((r) => setTimeout(r, 300));
    const time = await p.evaluate(
      () => __times.slice(-10).sort((a, b) => a - b)[Math.floor(Math.min(10, __times.length) / 2)],
    );
    fs.writeFileSync(`${OUT_DIR}/${name}-${engine}.png`, photo);
    return { who, st, ch, time };
  } finally {
    await p?.close();
  }
}
// the browser computes the difference of two PNGs so that no library is needed
async function difference(name) {
  const b = await browser(PREP),
    p = await b.newPage();
  try {
    const
      U = (j) => 'data:image/png;base64,' + fs.readFileSync(`${OUT_DIR}/${name}-${j}.png`).toString('base64');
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
        if (a.width != b.width || a.height != b.height) return { error: 'different size' };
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
          average: pr,
          psnr: mse ? 10 * Math.log10(65025 / mse) : 99,
          max: mx,
          over2: n2 / n,
          over8: n8 / n,
          places: top,
          w: a.width,
          h: a.height,
          image: c.toDataURL('image/png'),
        };
      },
      [U('webgl'), U('webgpu')],
    );
    if (r.image) {
      fs.writeFileSync(`${OUT_DIR}/${name}-difference.png`, Buffer.from(r.image.split(',')[1], 'base64'));
      delete r.image;
    }
    return r;
  } finally {
    await p.close();
  }
}

if (process.argv[1] && fs.realpathSync(process.argv[1]) == fileURLToPath(import.meta.url)) {
  const F = Buffer.from(page()),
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
    J = A.includes('--smoke') ? SMOKE : A.includes('--full') || !A.length ? Object.keys(SCENES) : A;
  let wrong = 0;
  for (const j of J) {
    try {
      const [a, b] = [await oneThing(j, 'webgl', port), await oneThing(j, 'webgpu', port)],
        r = await difference(j),
        k = a.st.findIndex((x, i) => x !== b.st[i]);
      Object.assign(r, {
        name: j,
        description: SCENES[j].kind,
        address: SCENES[j].h,
        frameCount: a.st.length,
        sameState: k < 0 && a.st.length == b.st.length,
        errors: [...a.ch, ...b.ch],
        engines: [a.who, b.who],
        js: [a.time, b.time],
        pec: +BAKE,
      });
      r.ok =
        !r.error &&
        r.sameState &&
        !r.errors.length &&
        a.who == 'WebGL2' &&
        b.who == 'WebGPU' &&
        r.average < 1 &&
        r.over8 < 0.005;
      fs.writeFileSync(`${OUT_DIR}/${j}.json`, JSON.stringify(r, null, 1));
      if (!r.ok) wrong++;
      console.log(
        r.ok ? 'OK   ' : 'ERROR',
        j.padEnd(9),
        r.error ||
          `average ${r.average.toFixed(3)}/255  PSNR ${r.psnr.toFixed(1)} dB  >8: ${(r.over8 * 100).toFixed(3)} %  max ${r.max}  state ${r.sameState ? 'identical' : 'DIFFERENT from frame ' + (k + 1)}  frames ${r.frameCount}  JS ${a.time.toFixed(1)}/${b.time.toFixed(1)} ms`,
        r.errors.slice(0, 3).join(' | '),
      );
    } catch (e) {
      wrong++;
      console.log('ERROR', j, e.message.slice(0, 400));
    }
  }
  for (const b of RUNNING.values()) await (await b).close();
  srv.close();
  process.exit(wrong ? 1 : 0);
}
