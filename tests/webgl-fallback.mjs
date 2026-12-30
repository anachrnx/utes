// Checks that the reef starts even where WebGPU is missing or fails: node tests/webgl-fallback.mjs (after npm run build)
import { chromium } from './browser-pool.mjs';
import http from 'http';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { PREP } from './compare-renderers.mjs';
const W = path.dirname(fileURLToPath(import.meta.url)) + '/../web';
const srv = http.createServer((q, r) => {
  const u = q.url.split('?')[0],
    f = W + (u == '/' ? '/index.html' : u);
  if (!/^\/(assets\/)?[\w.-]*$/.test(u) || !fs.existsSync(f)) {
    r.statusCode = 404;
    return r.end();
  }
  let t = fs.readFileSync(f);
  if (u == '/') {
    t = t.toString();
    for (const [a, b] of [
      ['BAKE = 4096', 'BAKE=512'],
      [
        'requestAnimationFrame(mainLoop)})</script>',
        "window.__engine=gl.engine||'WebGL2';window.__sn=()=>FRAME_NO;requestAnimationFrame(mainLoop)})</script>",
      ],
    ]) {
      const n = t.replace(a, b);
      if (n == t) throw Error('the build has changed: ' + a);
      t = n;
    }
  }
  r.setHeader('content-type', f.endsWith('.js') ? 'text/javascript' : 'text/html');
  r.end(t);
});
await new Promise((r) => srv.listen(0, r));
const Z = [
  ['s WebGPU', '', 'WebGPU', null, true],
  ['address ?webgl', '?webgl', 'WebGL2', null, true],
  [
    'a browser without WebGPU',
    '',
    'WebGL2',
    () => Object.defineProperty(Navigator.prototype, 'gpu', { get: () => undefined }),
  ],
  [
    'no suitable card',
    '',
    'WebGL2',
    () => {
      GPU.prototype.requestAdapter = async () => null;
    },
  ],
  [
    'the device cannot be opened',
    '',
    'WebGL2',
    () => {
      GPUAdapter.prototype.requestDevice = async () => {
        throw Error('test');
      };
    },
  ],
  [
    'the WebGPU canvas returns a scattered picture',
    '',
    'WebGL2',
    () => {
      Object.defineProperty(Navigator.prototype, 'userAgent', { get: () => 'X11; Linux x86_64' });
      const o = OffscreenCanvasRenderingContext2D.prototype.drawImage;
      OffscreenCanvasRenderingContext2D.prototype.drawImage = function (z) {
        return o.call(this, z, 16, 0);
      };
    },
  ],
  [
    'error in a shader',
    '',
    'WebGL2',
    () => {
      const o = GPUDevice.prototype.createShaderModule;
      GPUDevice.prototype.createShaderModule = function (x) {
        return o.call(this, { code: x.code.replace('fn main_', 'fn mainx_') });
      };
    },
  ],
  [
    'losing the card while running',
    '',
    'WebGL2',
    () => {
      let lose, device;
      Object.defineProperty(GPUDevice.prototype, 'lost', {
        get() {
          device = this;
          return new Promise((r) => (lose = r));
        },
      });
      // the loss comes after the first frame on WebGPU, so that the card is really used, and the device closes before the reload
      const rAF = requestAnimationFrame;
      window.requestAnimationFrame = function (cb) {
        return rAF.call(this, (t) => {
          cb(t);
          if (lose && window.__sn && __sn() > 0) {
            const r = lose;
            lose = null;
            setTimeout(() => {
              device.destroy();
              r({ reason: 'unknown', message: 'test' });
            }, 0);
          }
        });
      };
    },
  ],
];
let bad = 0;
const trial = async ([kind, q, ma, f, curtain]) => {
  const b = await chromium.launch({ args: PREP });
  try {
    const p = await b.newPage({ viewport: { width: 240, height: 150 } });
    p.setDefaultTimeout(180000); // losing the card makes two whole starts in a row (WebGPU + WebGL2 after the reload)
    const ch = [];
    p.on('pageerror', (e) => ch.push(e.message));
    if (f) await p.addInitScript(f);
    await p.addInitScript(() => {
      window.__isReady = [];
      const o = CSSStyleDeclaration.prototype.setProperty;
      CSSStyleDeclaration.prototype.setProperty = function (k, v, ...z) {
        if (k == '--prepared') __isReady.push(+v);
        return o.call(this, k, v, ...z);
      };
    });
    await p.goto(`http://localhost:${srv.address().port}/${q}#clean`);
    await p.waitForFunction((m) => window.__engine == m && __sn() > 1, ma, { polling: 200 });
    if (curtain) {
      // loading reaches the end and the screen disappears by itself
      await p.waitForFunction(() => !document.getElementById('loading'), null, { polling: 200 });
      const v = await p.evaluate(() => window.__isReady);
      if (!(v.length > 20 && v.at(-1) == 1 && v.every((x, i) => !i || x >= v[i - 1])))
        throw Error('loading progress: ' + v.join(' '));
    }
    const ok = !ch.length;
    if (!ok) bad++;
    console.log(ok ? 'OK   ' : 'ERROR', kind, '->', await p.evaluate(() => __engine), ch.join(' | '));
  } catch (e) {
    bad++;
    console.log('ERROR', kind, e.message.slice(0, 200));
  } finally {
    await b.close();
  }
};
for (let i = 0; i < Z.length; i += 2) await Promise.all(Z.slice(i, i + 2).map(trial));
srv.close();
process.exit(bad ? 1 : 0);
