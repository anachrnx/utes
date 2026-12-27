// Ověří, že útes naběhne i tam, kde WebGPU chybí nebo selže: node tests/webgl-fallback.mjs (po npm run build)
import { createRequire } from 'module';
import { execSync } from 'child_process';
import http from 'http';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { PREP } from './compare-renderers.mjs';
const req = createRequire(import.meta.url);
let chromium;
try {
  ({ chromium } = req('playwright'));
} catch (e) {
  ({ chromium } = req(execSync('npm root -g').toString().trim() + '/playwright'));
}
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
    // test neporovnává pixely, jen start a přepnutí jádra: bez načítací clony a s menšími texturami pečenými při startu
    for (const [a, b] of [
      [/<div id="nacitani"[\s\S]*?<\/div>/, ''],
      ['PEC = 4096', 'PEC = 256'],
      ['const TW = D.kuze || 1536,', 'const TW = 256,'],
      ['const x = tex(1024, 1024,', 'const x = tex(256, 256,'],
      ['gl.viewport(0, 0, 1024, 1024);', 'gl.viewport(0, 0, 256, 256);'],
      [
        'requestAnimationFrame(smycka)})</script>',
        "window.__jadro=gl.jadro||'WebGL2';window.__sn=()=>SNIM;requestAnimationFrame(smycka)})</script>",
      ],
    ]) {
      const n = t.replace(a, b);
      if (n == t) throw Error('sestavení se změnilo: ' + a);
      t = n;
    }
  }
  r.setHeader('content-type', f.endsWith('.js') ? 'text/javascript' : 'text/html');
  r.end(t);
});
await new Promise((r) => srv.listen(0, r));
const Z = [
  ['s WebGPU', '', 'WebGPU', null],
  ['adresa ?webgl', '?webgl', 'WebGL2', null],
  [
    'prohlížeč bez WebGPU',
    '',
    'WebGL2',
    () => Object.defineProperty(Navigator.prototype, 'gpu', { get: () => undefined }),
  ],
  [
    'žádná vhodná karta',
    '',
    'WebGL2',
    () => {
      GPU.prototype.requestAdapter = async () => null;
    },
  ],
  [
    'zařízení se nepodaří otevřít',
    '',
    'WebGL2',
    () => {
      GPUAdapter.prototype.requestDevice = async () => {
        throw Error('zkouška');
      };
    },
  ],
  [
    'chyba v shaderu',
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
    'ztráta karty za běhu',
    '',
    'WebGL2',
    () => {
      let ztrat, zar;
      Object.defineProperty(GPUDevice.prototype, 'lost', {
        get() {
          zar = this;
          return new Promise((r) => (ztrat = r));
        },
      });
      // ztráta přijde po prvním snímku na WebGPU, aby se karta opravdu použila, a zařízení se zavře před obnovením
      const rAF = requestAnimationFrame;
      window.requestAnimationFrame = function (cb) {
        return rAF.call(this, (t) => {
          cb(t);
          if (ztrat && window.__sn && __sn() > 0) {
            const r = ztrat;
            ztrat = null;
            setTimeout(() => {
              zar.destroy();
              r({ reason: 'unknown', message: 'zkouška' });
            }, 0);
          }
        });
      };
    },
  ],
];
let zle = 0;
const zk = async ([jm, q, ma, f]) => {
  const b = await chromium.launch({ args: PREP });
  try {
    const p = await b.newPage({ viewport: { width: 240, height: 150 } });
    p.setDefaultTimeout(180000); // ztráta karty dělá dva celé starty za sebou (WebGPU + po obnovení WebGL2)
    const ch = [];
    p.on('pageerror', (e) => ch.push(e.message));
    if (f) await p.addInitScript(f);
    await p.goto(`http://localhost:${srv.address().port}/${q}#cisto`);
    await p.waitForFunction((m) => window.__jadro == m && __sn() > 1, ma, { polling: 200 });
    const ok = !ch.length;
    if (!ok) zle++;
    console.log(ok ? 'OK   ' : 'CHYBA', jm, '->', await p.evaluate(() => __jadro), ch.join(' | '));
  } catch (e) {
    zle++;
    console.log('CHYBA', jm, e.message.slice(0, 200));
  } finally {
    await b.close();
  }
};
for (let i = 0; i < Z.length; i += 2) await Promise.all(Z.slice(i, i + 2).map(zk));
srv.close();
process.exit(zle ? 1 : 0);
