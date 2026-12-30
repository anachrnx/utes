// Development server without a build: npm run dev [-- --port=3000]
// The page is put together straight from src/ on every load and the meshes are sent as they lie in data/, so a change is visible right after saving
// (the page reloads itself). Options can be written directly after #, e.g. http://localhost:3000/#lab=fish:grouper&state=hunt.
// Listens only on this computer.
import fs from 'fs';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import { page, meshOf } from './build.mjs';
import { MESHES, IMAGES } from './assets.mjs';
import { checkScripts } from './validate-script.mjs';
import { NARRATION_DIR, LANGUAGES, ID_TO_FILE } from './validate-narration.mjs';

const REPO_ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const site = new Map(), // rounded meshes, computed once
  data = (n) => site.get(n) || site.set(n, meshOf(n)).get(n);
const RELOAD_SNIPPET = `<script>new EventSource('/changes').onmessage=()=>location.reload()</script>`;
// narrator recordings straight from data/narration/, the list in the same shape as after a build
const recording = (j, id) => path.join(NARRATION_DIR, ID_TO_FILE(j, id));
const listNarration = () => ({
  rows: JSON.parse(fs.readFileSync(path.join(NARRATION_DIR, 'narration.json'), 'utf8')).rows.map(({ id, cs, en }) => ({
    id,
    cs,
    en,
    file: Object.fromEntries(LANGUAGES.map((j) => [j, [`narration/${j}/${id}`, fs.statSync(recording(j, id)).size]])),
  })),
});
const pageValue = () => {
  const scripts = JSON.parse(fs.readFileSync('data/film-scripts.json', 'utf8')); // build.mjs reads it only once at start
  checkScripts(scripts);
  const files = Object.fromEntries([
    ...Object.keys(MESHES).map((n) => [n, [`data/${n}.bin`, data(n).length]]),
    ...Object.entries(IMAGES).map(([id, f]) => [id, [`data/${f}`, fs.statSync('data/' + f).size]]),
  ]);
  // the browser cache would keep old data under the same address
  return page({ files, web: null, narration: 'narration.json', layouts: {}, isRaw: true, scripts }).replace("const STORE = 'utes-data',", "const caches = null, STORE = 'utes-data',") + RELOAD_SNIPPET;
};

export function launchDev(port = 3000) {
  process.chdir(REPO_ROOT);
  const clients = new Set();
  let waiting = null;
  const watchers = ['src', 'data', 'scripts'].map((d) =>
    fs.watch(d, { recursive: true }, () => {
      clearTimeout(waiting);
      waiting = setTimeout(() => {
        site.clear();
        for (const r of clients) r.write('data: 1\n\n');
      }, 80);
    }),
  );
  const s = http.createServer((q, r) => {
    const sendTo = (type, content) => r.writeHead(200, { 'content-type': type, 'cache-control': 'no-store' }).end(content);
    let filePath;
    try {
      filePath = decodeURIComponent(q.url.split(/[?#]/)[0]);
    } catch (e) {
      return r.writeHead(400).end();
    }
    try {
      if (filePath == '/' || filePath == '/index.html') return sendTo('text/html; charset=utf-8', pageValue());
      if (filePath == '/changes') {
        r.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-store' }).write(':\n\n');
        clients.add(r);
        return q.on('close', () => clients.delete(r));
      }
      const [, n] = filePath.match(/^\/data\/(\w+)\.bin$/) || [];
      if (MESHES[n]) return sendTo('application/octet-stream', data(n));
      if (filePath == '/narration.json') return sendTo('application/json', JSON.stringify(listNarration()));
      const [, j, id] = filePath.match(/^\/narration\/(\w+)\/(\d+)$/) || [];
      if (LANGUAGES.includes(j) && fs.existsSync(recording(j, id))) return sendTo('audio/mp4', fs.readFileSync(recording(j, id)));
      const image = Object.values(IMAGES).find((f) => filePath == '/data/' + f);
      if (image) return sendTo('image/jpeg', fs.readFileSync('data/' + image));
      r.writeHead(404).end();
    } catch (e) {
      // an error in the sources (such as a missing translation) shows in the page, which reloads itself once it is fixed
      console.error(e.message);
      if (!r.headersSent) r.writeHead(500, { 'content-type': 'text/html; charset=utf-8' }).end('<pre>' + e.message.replace(/</g, '&lt;') + '</pre>' + RELOAD_SNIPPET);
    }
  });
  return new Promise((ok, ne) => {
    s.once('error', (e) => {
      watchers.forEach((h) => h.close()); // otherwise the file watching would keep the process alive
      ne(e);
    });
    s.listen(port, '127.0.0.1', () =>
      ok({
        url: `http://localhost:${s.address().port}`,
        close: () => {
          watchers.forEach((h) => h.close());
          s.closeAllConnections();
          s.close();
        },
      }),
    );
  });
}
if (import.meta.main) {
  const port = +(process.argv.find((a) => a.startsWith('--port=')) || '=3000').split('=')[1];
  launchDev(port).then(
    ({ url }) => console.log(`${url}\n${url}/#lab=fish:grouper&coral=branch@0,0,0+branch@1.4,0,0&state=hunt&start=-3,0,0&target=3,0,0&debug=vectors,trail,hitbox\n${url}/#lab=director`),
    (e) => {
      console.error(e.code == 'EADDRINUSE' ? `port ${port} is taken, try --port=3001` : e.message);
      process.exitCode = 1;
    },
  );
}
