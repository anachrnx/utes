// Shared browser and web server for tests with Playwright.
// Under scripts/test.mjs one Chromium runs for all tests (UTES_BROWSER_WS), every test only connects to it and gets
// its own windows; closing disconnects it and cleans up. A test started alone launches its own browser. In both cases it is enough to use
//   import { chromium } from './browser-pool.mjs';   const b = await chromium.launch({ args: PREP });
import { createRequire } from 'module';
import { execSync } from 'child_process';
import fs from 'fs';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
const REPO_ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'),
  req = createRequire(import.meta.url),
  playwright = () => {
    try {
      return req('playwright');
    } catch (e) {
      try {
        return req(execSync('npm root -g').toString().trim() + '/playwright');
      } catch (e2) {
        console.error(
          'Playwright is missing: npm install -g playwright, or point NODE_PATH to the node_modules folder that has it',
        );
        process.exit(1);
      }
    }
  };
const { chromium: custom, webkit } = playwright();
export { webkit };
// what makes results in a browser differ between computers and after an update (scripts/test-cache.mjs); the browser is not started for it
export const browserVersions = () =>
  [custom, webkit]
    .map((b) => {
      const f = b.executablePath(),
        s = fs.existsSync(f) ? fs.statSync(f) : { size: 0, mtimeMs: 0 };
      return `${f} ${s.size} ${Math.round(s.mtimeMs)}`;
    })
    .concat(PREP)
    .join('\n');

// Drawing by the processor: the same everywhere, but slow.
export const PREP_SW = [
  '--enable-unsafe-webgpu',
  '--use-webgpu-adapter=swiftshader',
  '--use-angle=swiftshader',
  '--enable-features=Vulkan',
  '--use-vulkan=swiftshader',
  '--enable-unsafe-swiftshader',
  '--ignore-gpu-blocklist',
  '--disable-gpu-watchdog',
];
// On a Mac the tests are drawn by real graphics (Metal), which is much faster.
// UTES_SOFTWARE=1 forces the processor, outside a Mac it always applies.
export const PREP =
  process.platform == 'darwin' && !process.env.UTES_SOFTWARE
    ? [
        '--enable-unsafe-webgpu',
        '--use-angle=metal',
        '--enable-gpu',
        '--ignore-gpu-blocklist',
        '--disable-gpu-watchdog',
      ]
    : PREP_SW;

// A page for tests that try the controls and texts, not the picture: small textures shorten the loading
export const lighten = (html) =>
  [
    ['BAKE = 4096', 'BAKE = 256'],
    ['(D.skin || 1536)', '192'],
  ].reduce((s, [a, na]) => {
    if (!s.includes(a)) throw Error('the build has changed: missing ' + a);
    return s.replace(a, () => na);
  }, html);

const equally = (a = []) => !a.length || a.join() == PREP.join();
export const chromium = {
  // the shared browser has the PREP options; whoever wants others gets their own
  launch: (o = {}) =>
    process.env.UTES_BROWSER_WS && equally(o.args) && Object.keys(o).every((k) => k == 'args')
      ? custom.connect(process.env.UTES_BROWSER_WS)
      : custom.launch(o),
  launchServer: (o) => custom.launchServer(o),
};

// Tests of texts and controls do not need the picture: the whole game runs, only the graphics draw nothing. On a processor it is many times faster.
export const withoutDrawing = (target) =>
  target.addInitScript(() => {
    for (const k of ['drawArrays', 'drawElements', 'drawArraysInstanced', 'drawElementsInstanced', 'blitFramebuffer'])
      WebGL2RenderingContext.prototype[k] = () => {};
  });

// Displays of the iPhone Duo in Safari (sizes from AGENTS.md): screen stays the same after unfolding, only the page window changes
const IPHONE =
    'Mozilla/5.0 (iPhone; CPU iPhone OS 27_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/27.1 Mobile/15E148 Safari/604.1',
  duo = (width, height) => ({
    viewport: { width, height },
    screen: { width: 466, height: 678 },
    deviceScaleFactor: 3,
    isMobile: true,
    hasTouch: true,
    userAgent: IPHONE,
  });
export const DUO = {
  outer: duo(382, 580),
  innerHeightPx: duo(669, 819),
  innerWidthPx: duo(951, 537),
};

const TYPES = {
  html: 'text/html',
  js: 'text/javascript',
  json: 'application/json',
  bin: 'application/octet-stream',
  jpg: 'image/jpeg',
  png: 'image/png',
  svg: 'image/svg+xml',
  ico: 'image/x-icon',
  webmanifest: 'application/manifest+json',
  m4a: 'audio/mp4',
};
// a server over a folder in the repository (web/ by default), only for this computer. port 0 = a free one
export const server = (folder = 'web', port = 0) =>
  new Promise((ok, ne) => {
    const root = path.resolve(REPO_ROOT, folder),
      saw = { n: 0, lastSeenAt: 0 }, // how many files have been sent and when the last one; the simulator recognises a loaded page by it
      s = http.createServer((q, r) => {
        r.on('close', () => (saw.n++, (saw.lastSeenAt = Date.now())));
        const f = path.join(root, decodeURIComponent(q.url.split(/[?#]/)[0]).replace(/\/$/, '/index.html'));
        if (!f.startsWith(root + path.sep) || !fs.existsSync(f) || fs.statSync(f).isDirectory())
          return r.writeHead(404).end();
        r.writeHead(200, { 'content-type': TYPES[path.extname(f).slice(1)] || 'application/octet-stream' });
        fs.createReadStream(f).pipe(r);
      });
    s.once('error', ne);
    s.listen(port, '127.0.0.1', () =>
      ok({ url: `http://localhost:${s.address().port}`, saw, close: () => s.closeAllConnections() || s.close() }),
    );
  });
