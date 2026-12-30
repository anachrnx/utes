// Společný prohlížeč a webový server pro testy s Playwrightem.
// Pod scripts/test.mjs běží jeden Chromium pro všechny testy (UTES_BROWSER_WS), každý test se k němu jen připojí a dostane
// vlastní okna; zavřením se odpojí a po sobě uklidí. Test puštěný samostatně si prohlížeč spustí sám. V obou případech stačí
//   import { chromium } from './browser-pool.mjs';   const b = await chromium.launch({ args: PREP });
import { createRequire } from 'module';
import { execSync } from 'child_process';
import fs from 'fs';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
const KORE = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'),
  req = createRequire(import.meta.url),
  playwright = () => {
    try {
      return req('playwright');
    } catch (e) {
      try {
        return req(execSync('npm root -g').toString().trim() + '/playwright');
      } catch (e2) {
        console.error('chybí Playwright: npm install -g playwright, nebo v NODE_PATH ukaž na složku node_modules, kde je');
        process.exit(1);
      }
    }
  };
const { chromium: vlastni, webkit } = playwright();
export { webkit };
// čím se výsledky v prohlížeči liší mezi počítači a po aktualizaci (scripts/test-cache.mjs); prohlížeč se kvůli tomu nespouští
export const verzeProhlizecu = () =>
  [vlastni, webkit]
    .map((b) => {
      const f = b.executablePath(),
        s = fs.existsSync(f) ? fs.statSync(f) : { size: 0, mtimeMs: 0 };
      return `${f} ${s.size} ${Math.round(s.mtimeMs)}`;
    })
    .concat(PREP)
    .join('\n');

// Kreslení procesorem: všude stejné, ale pomalé.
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
// Na Macu kreslí testy skutečná grafika (Metal), je to mnohem rychlejší.
// UTES_SOFTWARE=1 vynutí procesor, jinde než na Macu platí vždy.
export const PREP =
  process.platform == 'darwin' && !process.env.UTES_SOFTWARE
    ? ['--enable-unsafe-webgpu', '--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--disable-gpu-watchdog']
    : PREP_SW;

// Stránka pro testy, které zkoušejí ovládání a texty, ne obraz: malé textury zkrátí načítání. Bez grafické karty se navíc nekreslí
// velké sítě, ryby ani voda (trvalo by to minuty) a na grafiku se čeká čtením z paměti, protože dotaz na závoru se tam táhne desítky vteřin.
export const odlehci = (html) =>
  [
    ['PEC = 4096', 'PEC = 256'],
    ['(D.kuze || 1536)', '192'],
    ...(PREP === PREP_SW
      ? [
          ["(H.get('bez') || '')", "'rasy,ryba0,konec'"],
          ['gl.drawElements(gl.TRIANGLES, n || s.m, s.t, 0)', '(n || s.m) < 3e4 && gl.drawElements(gl.TRIANGLES, n || s.m, s.t, 0)'],
          [
            'gl.clientWaitSync(f, 0, 0) == gl.TIMEOUT_EXPIRED',
            `[gl.createBuffer()].some((x) => {
              gl.bindBuffer(gl.COPY_READ_BUFFER, x);
              gl.bufferData(gl.COPY_READ_BUFFER, 4, gl.STREAM_READ);
              gl.getBufferSubData(gl.COPY_READ_BUFFER, 0, new Uint8Array(4));
              gl.deleteBuffer(x);
            })`,
          ],
        ]
      : []),
  ].reduce((s, [a, na]) => {
    if (!s.includes(a)) throw Error('sestavení se změnilo: chybí ' + a);
    return s.replace(a, () => na);
  }, html);

const stejne = (a = []) => !a.length || a.join() == PREP.join();
export const chromium = {
  // sdílený prohlížeč má přepínače PREP; kdo chce jiné, dostane vlastní
  launch: (o = {}) =>
    process.env.UTES_BROWSER_WS && stejne(o.args) && Object.keys(o).every((k) => k == 'args')
      ? vlastni.connect(process.env.UTES_BROWSER_WS)
      : vlastni.launch(o),
  launchServer: (o) => vlastni.launchServer(o),
};

// Displeje iPhonu Duo v Safari (rozměry z AGENTS.md): screen zůstává po rozevření stejná, mění se jen okno stránky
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
  vnejsi: duo(382, 580),
  vnitrniVyska: duo(669, 819),
  vnitrniSirka: duo(951, 537),
};

const TYPY = { html: 'text/html', js: 'text/javascript', json: 'application/json', bin: 'application/octet-stream', jpg: 'image/jpeg', png: 'image/png', svg: 'image/svg+xml', ico: 'image/x-icon', webmanifest: 'application/manifest+json', m4a: 'audio/mp4' };
// server nad složkou v repu (výchozí web/), jen pro tenhle počítač. port 0 = volný
export const server = (slozka = 'web', port = 0) =>
  new Promise((ok, ne) => {
    const koren = path.resolve(KORE, slozka),
      videl = { n: 0, naposled: 0 }, // kolik souborů už odešlo a kdy poslední; podle toho simulátor pozná načtenou stránku
      s = http.createServer((q, r) => {
        r.on('close', () => (videl.n++, (videl.naposled = Date.now())));
        const f = path.join(koren, decodeURIComponent(q.url.split(/[?#]/)[0]).replace(/\/$/, '/index.html'));
        if (!f.startsWith(koren + path.sep) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) return r.writeHead(404).end();
        r.writeHead(200, { 'content-type': TYPY[path.extname(f).slice(1)] || 'application/octet-stream' });
        fs.createReadStream(f).pipe(r);
      });
    s.once('error', ne);
    s.listen(port, '127.0.0.1', () => ok({ url: `http://localhost:${s.address().port}`, videl, zavri: () => s.closeAllConnections() || s.close() }));
  });
